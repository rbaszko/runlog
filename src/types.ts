/** Trening biegacza w postaci używanej przez aplikację (camelCase). */
export interface Workout {
  id: string;
  /** Data kalendarzowa treningu, ISO `YYYY-MM-DD`. */
  workoutDate: string;
  distanceKm: number;
  elevationGainM: number;
  /** Czas trwania w sekundach; `null`, gdy biegacz go nie podał. */
  durationSeconds: number | null;
  createdAt: string;
}

/** Dane potrzebne do dodania treningu; `user_id` nadaje baza (`auth.uid()`). */
export type CreateWorkoutCommand = Omit<Workout, "id" | "createdAt">;

/** Bieg docelowy biegacza (co najwyżej jeden na biegacza). */
export interface TargetRace {
  id: string;
  /** Opcjonalna nazwa biegu; `null`, gdy biegacz jej nie podał. */
  name: string | null;
  /** Data kalendarzowa biegu, ISO `YYYY-MM-DD`. */
  raceDate: string;
  distanceKm: number;
  elevationGainM: number;
  createdAt: string;
  updatedAt: string;
}

/** Dane potrzebne do wpisania lub zmiany biegu docelowego. */
export type UpsertTargetRaceCommand = Omit<TargetRace, "id" | "createdAt" | "updatedAt">;
