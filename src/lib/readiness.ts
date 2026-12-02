// Reguła oceny gotowości (S-03). Źródło: context/foundation/prd.md → Business Logic → Parametry reguły.
// Czysta funkcja bez Supabase: te same treningi, bieg i dzień zawsze dają ten sam wynik.
// Decyzje doprecyzowujące PRD: context/archive/2026-11-25-readiness-score/plan.md → „Decyzje”.

import { daysBetween, SCORING_WEEKS, scoringWeekIndex } from "@/lib/dates";
import type {
  Readiness,
  ReadinessCategory,
  ReadinessComponent,
  ReadinessComponentKey,
  TargetRace,
  Workout,
} from "@/types";

/** Minimum danych: tyle 7-dniowych bloków okna musi mieć co najmniej jeden trening. */
export const MIN_WEEKS_WITH_WORKOUTS = 4;
/** Bieg jest „płaski”, gdy jego przewyższenie na km jest poniżej tej wartości (m/km). */
export const FLAT_RACE_MAX_ELEVATION_PER_KM = 5;

const WEIGHTS: Record<ReadinessComponentKey, number> = {
  longestRun: 30,
  weeklyVolume: 30,
  elevation: 25,
  regularity: 15,
};

const LABELS: Record<ReadinessComponentKey, string> = {
  longestRun: "Najdłuższy trening",
  weeklyVolume: "Tygodniowa objętość",
  elevation: "Przewyższenie na km",
  regularity: "Regularność",
};

/** Najdłuższy trening ≥ 50% dystansu biegu (× oczekiwany poziom). */
const LONGEST_RUN_SHARE = 0.5;
/** Średnia z najmocniejszych tygodni ≥ 70% dystansu biegu (× oczekiwany poziom). */
const WEEKLY_VOLUME_SHARE = 0.7;
const STRONGEST_WEEKS = 4;
/** D+/km treningów ≥ 75% D+/km biegu (× oczekiwany poziom). */
const ELEVATION_SHARE = 0.75;
/** ≥ 75% tygodni okna z co najmniej 3 treningami (bez skalowania). */
const REGULARITY_SHARE = 0.75;
const REGULARITY_MIN_WORKOUTS = 3;

/**
 * Oczekiwany poziom zależny od czasu do startu: 50% przy ≥ 12 tygodniach, liniowo do 100% przy 2 tygodniach,
 * potem stały (tapering). Tygodnie liczone ciągle (dni / 7).
 */
export function expectedLevel(weeksToRace: number): number {
  if (weeksToRace >= 12) return 0.5;
  if (weeksToRace <= 2) return 1;
  return 0.5 + ((12 - weeksToRace) / 10) * 0.5;
}

/** Kategoria dla wyniku całkowitego 0–100. */
export function readinessCategory(score: number): ReadinessCategory {
  if (score >= 80) return "Gotowy";
  if (score >= 50) return "W trakcie przygotowań";
  return "Niegotowy";
}

/**
 * Zaokrąglenie do 0,01. Progi, wartości i punkty składowych są zaokrąglane, zanim się je porówna lub zsumuje,
 * żeby błąd zmiennoprzecinkowy (np. próg 30.000000000000004) nie przesuwał składowej do braków ani wyniku
 * do innej kategorii. Dokładność 0,01 odpowiada danym (dystans numeric(6,2)) i temu, co widzi biegacz.
 */
function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function component(
  key: ReadinessComponentKey,
  unit: string,
  rawActual: number,
  rawThreshold: number,
  flatRace = false,
): ReadinessComponent {
  const actual = round2(rawActual);
  const threshold = round2(rawThreshold);
  const ratio = flatRace || threshold <= 0 ? 1 : Math.min(1, actual / threshold);
  const maxPoints = WEIGHTS[key];
  return {
    key,
    label: LABELS[key],
    unit,
    actual,
    threshold,
    ratio,
    points: round2(ratio * maxPoints),
    maxPoints,
    ...(flatRace ? { flatRace: true } : {}),
  };
}

/** Ocena gotowości biegacza do biegu docelowego na dzień `today` (`YYYY-MM-DD`, strefa aplikacji). */
export function computeReadiness(workouts: Workout[], race: TargetRace | null, today: string): Readiness {
  if (!race) return { kind: "no-race" };

  const daysToRace = daysBetween(today, race.raceDate);
  if (daysToRace < 0) return { kind: "race-passed" };

  const weekDistance: number[] = Array.from({ length: SCORING_WEEKS }, () => 0);
  const weekCount: number[] = Array.from({ length: SCORING_WEEKS }, () => 0);
  let longestRun = 0;
  let totalDistance = 0;
  let totalElevation = 0;

  for (const workout of workouts) {
    const week = scoringWeekIndex(workout.workoutDate, today);
    if (week === null) continue;
    weekDistance[week] += workout.distanceKm;
    weekCount[week] += 1;
    longestRun = Math.max(longestRun, workout.distanceKm);
    totalDistance += workout.distanceKm;
    totalElevation += workout.elevationGainM;
  }

  const weeksWithWorkouts = weekCount.filter((count) => count > 0).length;
  if (weeksWithWorkouts < MIN_WEEKS_WITH_WORKOUTS) {
    return { kind: "insufficient-data", weeksWithWorkouts, requiredWeeks: MIN_WEEKS_WITH_WORKOUTS };
  }

  const level = expectedLevel(daysToRace / 7);

  const strongestWeeks = [...weekDistance].sort((a, b) => b - a).slice(0, STRONGEST_WEEKS);
  const weeklyVolume = strongestWeeks.reduce((sum, km) => sum + km, 0) / STRONGEST_WEEKS;

  const trainingElevationPerKm = totalDistance > 0 ? totalElevation / totalDistance : 0;
  const raceElevationPerKm = race.distanceKm > 0 ? race.elevationGainM / race.distanceKm : 0;
  const flatRace = raceElevationPerKm < FLAT_RACE_MAX_ELEVATION_PER_KM;

  const regularWeeks = weekCount.filter((count) => count >= REGULARITY_MIN_WORKOUTS).length;
  const regularityPercent = (regularWeeks / SCORING_WEEKS) * 100;

  const components: ReadinessComponent[] = [
    component("longestRun", "km", longestRun, race.distanceKm * LONGEST_RUN_SHARE * level),
    component("weeklyVolume", "km/tydz.", weeklyVolume, race.distanceKm * WEEKLY_VOLUME_SHARE * level),
    component(
      "elevation",
      "m/km",
      trainingElevationPerKm,
      flatRace ? 0 : raceElevationPerKm * ELEVATION_SHARE * level,
      flatRace,
    ),
    component("regularity", "%", regularityPercent, REGULARITY_SHARE * 100),
  ];

  // Punkty składowych są już zaokrąglone do 0,01; suma do pełnych punktów (PRD: „wynik zaokrąglany”).
  const score = Math.round(round2(components.reduce((sum, c) => sum + c.points, 0)));

  return {
    kind: "score",
    score,
    category: readinessCategory(score),
    expectedLevel: level,
    components,
    strengths: components.filter((c) => c.ratio >= 1).map((c) => c.key),
    gaps: components.filter((c) => c.ratio < 1).map((c) => c.key),
  };
}
