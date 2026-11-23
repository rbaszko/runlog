import type { SupabaseClient } from "@supabase/supabase-js";
import type { CreateWorkoutCommand, Workout } from "@/types";

// Dostęp do tabeli `public.workouts`. Izolację danych gwarantuje RLS (tylko wiersze z user_id = auth.uid());
// jawny filtr po userId w listWorkouts to obrona w głąb, nie jedyna bariera.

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

/** Treningi biegacza, najnowsze na górze (data treningu, potem kolejność dodania). */
export async function listWorkouts(supabase: SupabaseClient, userId: string): Promise<Workout[]> {
  const { data, error } = await supabase
    .from("workouts")
    .select(WORKOUT_COLUMNS)
    .eq("user_id", userId)
    .order("workout_date", { ascending: false })
    .order("created_at", { ascending: false })
    .overrideTypes<WorkoutRow[], { merge: false }>();

  if (error) {
    throw new Error(`listWorkouts failed: ${error.message}`);
  }
  return data.map(toWorkout);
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
