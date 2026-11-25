import type { SupabaseClient } from "@supabase/supabase-js";
import { clampPage, pageCount } from "@/lib/pagination";
import type { CreateWorkoutCommand, UpdateWorkoutCommand, Workout } from "@/types";

// Dostęp do tabeli `public.workouts`. Izolację danych gwarantuje RLS (tylko wiersze z user_id = auth.uid());
// jawny filtr po userId w listWorkouts i listWorkoutsPage to obrona w głąb, nie jedyna bariera.
// Operacje na jednym treningu nie dostają błędu dla cudzego wiersza — RLS zwraca 0 wierszy, a serwis
// zwraca wtedy `null`/`false` („brak treningu”), żeby nie ujawniać, czy cudzy trening istnieje.

interface WorkoutRow {
  id: string;
  workout_date: string;
  distance_km: number | string;
  elevation_gain_m: number;
  duration_seconds: number | null;
  created_at: string;
}

const WORKOUT_COLUMNS = "id, workout_date, distance_km, elevation_gain_m, duration_seconds, created_at";

function toWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    workoutDate: row.workout_date,
    // numeric z PostgREST może przyjść jako string — normalizujemy do number.
    distanceKm: Number(row.distance_km),
    elevationGainM: row.elevation_gain_m,
    durationSeconds: row.duration_seconds,
    createdAt: row.created_at,
  };
}

/** Treningi biegacza, najnowsze na górze (data treningu, potem kolejność dodania, `id` dla stałej kolejności). */
export async function listWorkouts(supabase: SupabaseClient, userId: string): Promise<Workout[]> {
  const { data, error } = await supabase
    .from("workouts")
    .select(WORKOUT_COLUMNS)
    .eq("user_id", userId)
    .order("workout_date", { ascending: false })
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .overrideTypes<WorkoutRow[], { merge: false }>();

  if (error) {
    throw new Error(`listWorkouts failed: ${error.message}`);
  }
  return data.map(toWorkout);
}

// Kod PostgREST dla `range` poza liczbą wierszy (HTTP 416).
const RANGE_NOT_SATISFIABLE = "PGRST103";

export interface WorkoutsPage {
  workouts: Workout[];
  /** Strona po przycięciu do zakresu (`clampPage`) — ta, którą faktycznie pokazujemy. */
  page: number;
  pageCount: number;
  total: number;
}

/**
 * Jedna strona treningów biegacza (kolejność jak w `listWorkouts`, z `id` jako ostatnim kluczem dla stabilnych stron).
 * Najpierw liczba treningów, potem przycięcie strony, dopiero potem `range`: PostgREST odpowiada błędem 416
 * na zakres poza danymi zamiast pustej listy. Gdy treningów ubędzie między zapytaniami (druga karta), `range`
 * dostaje 416 (`PGRST103`) — wtedy raz liczymy od nowa i pobieramy przeliczoną stronę zamiast pokazywać błąd.
 */
export async function listWorkoutsPage(
  supabase: SupabaseClient,
  userId: string,
  requestedPage: number,
  pageSize: number,
): Promise<WorkoutsPage> {
  for (let attempt = 1; ; attempt++) {
    const { count, error: countError } = await supabase
      .from("workouts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId);

    if (countError) {
      throw new Error(`listWorkoutsPage count failed: ${countError.message}`);
    }

    const total = count ?? 0;
    const pages = pageCount(total, pageSize);
    const page = clampPage(requestedPage, pages);
    if (total === 0) {
      return { workouts: [], page, pageCount: pages, total };
    }

    const from = (page - 1) * pageSize;
    const { data, error } = await supabase
      .from("workouts")
      .select(WORKOUT_COLUMNS)
      .eq("user_id", userId)
      .order("workout_date", { ascending: false })
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + pageSize - 1)
      .overrideTypes<WorkoutRow[], { merge: false }>();

    if (error?.code === RANGE_NOT_SATISFIABLE && attempt < 2) {
      continue;
    }
    if (error) {
      throw new Error(`listWorkoutsPage failed: ${error.message}`);
    }
    return { workouts: data.map(toWorkout), page, pageCount: pages, total };
  }
}

/** Dodaje trening zalogowanemu biegaczowi; `user_id` nadaje baza (domyślnie `auth.uid()`). */
export async function createWorkout(supabase: SupabaseClient, command: CreateWorkoutCommand): Promise<Workout> {
  const { data, error } = await supabase
    .from("workouts")
    .insert({
      workout_date: command.workoutDate,
      distance_km: command.distanceKm,
      elevation_gain_m: command.elevationGainM,
      duration_seconds: command.durationSeconds,
    })
    .select(WORKOUT_COLUMNS)
    .single<WorkoutRow>();

  if (error) {
    throw new Error(`createWorkout failed: ${error.message}`);
  }
  return toWorkout(data);
}

/** Trening o danym `id` albo `null`, gdy nie istnieje lub należy do innego biegacza (RLS). */
export async function getWorkout(supabase: SupabaseClient, id: string): Promise<Workout | null> {
  const { data, error } = await supabase
    .from("workouts")
    .select(WORKOUT_COLUMNS)
    .eq("id", id)
    .maybeSingle<WorkoutRow>();

  if (error) {
    throw new Error(`getWorkout failed: ${error.message}`);
  }
  return data ? toWorkout(data) : null;
}

/** Zmienia pola treningu; `null`, gdy trening nie istnieje lub należy do innego biegacza (RLS: 0 wierszy). */
export async function updateWorkout(
  supabase: SupabaseClient,
  id: string,
  command: UpdateWorkoutCommand,
): Promise<Workout | null> {
  const { data, error } = await supabase
    .from("workouts")
    .update({
      workout_date: command.workoutDate,
      distance_km: command.distanceKm,
      elevation_gain_m: command.elevationGainM,
      duration_seconds: command.durationSeconds,
    })
    .eq("id", id)
    .select(WORKOUT_COLUMNS)
    .maybeSingle<WorkoutRow>();

  if (error) {
    throw new Error(`updateWorkout failed: ${error.message}`);
  }
  return data ? toWorkout(data) : null;
}

/** Usuwa trening; `false`, gdy trening nie istnieje lub należy do innego biegacza (RLS: 0 wierszy). */
export async function deleteWorkout(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await supabase.from("workouts").delete().eq("id", id).select("id");

  if (error) {
    throw new Error(`deleteWorkout failed: ${error.message}`);
  }
  return data.length > 0;
}
