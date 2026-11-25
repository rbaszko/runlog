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

/** Dane do zmiany treningu — te same pola i reguły co przy dodawaniu. */
export type UpdateWorkoutCommand = CreateWorkoutCommand;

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

/** Składowe oceny gotowości (PRD, Business Logic → Parametry reguły). */
export type ReadinessComponentKey = "longestRun" | "weeklyVolume" | "elevation" | "regularity";

export type ReadinessCategory = "Niegotowy" | "W trakcie przygotowań" | "Gotowy";

/** Jedna składowa oceny: wartość biegacza względem (skalowanego) progu i przyznane punkty. */
export interface ReadinessComponent {
  key: ReadinessComponentKey;
  /** Polska nazwa składowej do wyświetlenia. */
  label: string;
  /** Jednostka `actual` i `threshold` do wyświetlenia (np. „km”, „m/km”, „%”). */
  unit: string;
  /** Wartość biegacza (dla regularności: odsetek tygodni 0–100). */
  actual: number;
  /** Próg dający 100% składowej, zaokrąglony do 0,01 (dla przewyższenia na płaskim biegu: 0). */
  threshold: number;
  /** Stosunek do progu, ograniczony do 0–1. */
  ratio: number;
  /** Punkty `ratio × maxPoints`, zaokrąglone do 0,01. */
  points: number;
  maxPoints: number;
  /** Tylko dla przewyższenia: bieg płaski (D+/km poniżej progu) — składowa daje pełne punkty. */
  flatRace?: boolean;
}

/** Wynik oceny gotowości albo powód, dla którego wyniku nie ma. */
export type Readiness =
  | { kind: "no-race" }
  | { kind: "race-passed" }
  | { kind: "insufficient-data"; weeksWithWorkouts: number; requiredWeeks: number }
  | {
      kind: "score";
      /** Wynik całkowity 0–100. */
      score: number;
      category: ReadinessCategory;
      /** Oczekiwany poziom 0,5–1 zależny od czasu do startu. */
      expectedLevel: number;
      components: ReadinessComponent[];
      /** Składowe ≥ 100% progu. */
      strengths: ReadinessComponentKey[];
      /** Składowe < 100% progu. */
      gaps: ReadinessComponentKey[];
    };
