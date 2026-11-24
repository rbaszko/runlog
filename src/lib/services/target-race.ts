import type { SupabaseClient } from "@supabase/supabase-js";
import type { TargetRace, UpsertTargetRaceCommand } from "@/types";

// Dostęp do tabeli `public.target_races` (co najwyżej jeden wiersz na biegacza, unique user_id).
// Izolację danych gwarantuje RLS (tylko wiersze z user_id = auth.uid()); jawny filtr po userId to obrona w głąb.

interface TargetRaceRow {
  id: string;
  name: string | null;
  race_date: string;
  distance_km: number | string;
  elevation_gain_m: number;
  created_at: string;
  updated_at: string;
}

const TARGET_RACE_COLUMNS = "id, name, race_date, distance_km, elevation_gain_m, created_at, updated_at";

function toTargetRace(row: TargetRaceRow): TargetRace {
  return {
    id: row.id,
    name: row.name,
    raceDate: row.race_date,
    // numeric z PostgREST może przyjść jako string — normalizujemy do number.
    distanceKm: Number(row.distance_km),
    elevationGainM: row.elevation_gain_m,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** Bieg docelowy biegacza albo `null`, gdy jeszcze go nie wpisał. */
export async function getTargetRace(supabase: SupabaseClient, userId: string): Promise<TargetRace | null> {
  const { data, error } = await supabase
    .from("target_races")
    .select(TARGET_RACE_COLUMNS)
    .eq("user_id", userId)
    .maybeSingle<TargetRaceRow>();

  if (error) {
    throw new Error(`getTargetRace failed: ${error.message}`);
  }
  return data ? toTargetRace(data) : null;
}

/**
 * Wpisuje albo zastępuje bieg docelowy biegacza (upsert po `user_id`).
 * `user_id` musi być podany jawnie — bez niego PostgREST nie ma wartości do rozstrzygnięcia konfliktu;
 * polityki RLS (`with check user_id = auth.uid()`) i tak odrzucą cudze id.
 */
export async function upsertTargetRace(
  supabase: SupabaseClient,
  userId: string,
  command: UpsertTargetRaceCommand,
): Promise<TargetRace> {
  const { data, error } = await supabase
    .from("target_races")
    .upsert(
      {
        user_id: userId,
        name: command.name,
        race_date: command.raceDate,
        distance_km: command.distanceKm,
        elevation_gain_m: command.elevationGainM,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    )
    .select(TARGET_RACE_COLUMNS)
    .single<TargetRaceRow>();

  if (error) {
    throw new Error(`upsertTargetRace failed: ${error.message}`);
  }
  return toTargetRace(data);
}
