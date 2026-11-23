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
