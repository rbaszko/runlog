import { z } from "zod";
import { addDays } from "@/lib/dates";
import { parseDuration } from "@/lib/format";
import type { CreateWorkoutCommand } from "@/types";

// Jedna definicja reguł dla formularza (wyspa React) i `POST /api/workouts`.
// „Dziś” przychodzi z zewnątrz (fabryka schematu), bo w obu miejscach musi być datą warszawską z serwera,
// nie datą ze strefy przeglądarki.

export const MIN_WORKOUT_DATE = "2000-01-01";
export const MAX_DISTANCE_KM = 1000;
export const MAX_ELEVATION_GAIN_M = 30000;
/** Górna granica czasu (wyłącznie): 100 h. */
export const MAX_DURATION_SECONDS = 360000;

/** Surowe wartości pól formularza — zawsze stringi, tak jak w `FormData`. */
export interface WorkoutFormValues {
  workoutDate: string;
  distanceKm: string;
  elevationGainM: string;
  duration: string;
}

export const WORKOUT_FORM_FIELDS = ["workoutDate", "distanceKm", "elevationGainM", "duration"] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_PATTERN = /^\d+(?:\.(\d+))?$/;
const INTEGER_PATTERN = /^\d+$/;

function fail(ctx: z.RefinementCtx, message: string): never {
  ctx.addIssue({ code: "custom", message });
  return z.NEVER;
}

function workoutDateField(today: string) {
  return z.string().transform((raw, ctx) => {
    const value = raw.trim();
    if (!value) return fail(ctx, "Podaj datę treningu");
    // addDays(d, 0) normalizuje datę — dla nieistniejącego dnia (np. 2026-02-30) wynik się różni.
    if (!DATE_PATTERN.test(value) || addDays(value, 0) !== value) return fail(ctx, "Podaj poprawną datę");
    if (value < MIN_WORKOUT_DATE) return fail(ctx, "Data nie może być wcześniejsza niż 1 stycznia 2000");
    if (value > today) return fail(ctx, "Data nie może być z przyszłości");
    return value;
  });
}

const distanceKmField = z.string().transform((raw, ctx) => {
  const value = raw.trim().replace(",", ".");
  if (!value) return fail(ctx, "Podaj dystans");
  const match = DECIMAL_PATTERN.exec(value);
  if (!match) return fail(ctx, "Podaj dystans jako liczbę, np. 12,5");
  if (match[1] && match[1].length > 2) return fail(ctx, "Dystans może mieć najwyżej 2 miejsca po przecinku");
  const km = Number(value);
  if (km <= 0) return fail(ctx, "Dystans musi być większy od 0");
  if (km > MAX_DISTANCE_KM) return fail(ctx, `Dystans nie może przekraczać ${MAX_DISTANCE_KM} km`);
  return km;
});

const elevationGainMField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return fail(ctx, "Podaj przewyższenie (0, jeśli było płasko)");
  if (!INTEGER_PATTERN.test(value)) return fail(ctx, "Przewyższenie musi być liczbą całkowitą nie mniejszą niż 0");
  const meters = Number(value);
  if (meters > MAX_ELEVATION_GAIN_M) return fail(ctx, "Przewyższenie nie może przekraczać 30 000 m");
  return meters;
});

const durationField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return null;
  const seconds = parseDuration(value);
  if (seconds === null) return fail(ctx, "Podaj czas w formacie h:mm:ss lub mm:ss");
  if (seconds <= 0) return fail(ctx, "Czas musi być dłuższy niż 0");
  if (seconds >= MAX_DURATION_SECONDS) return fail(ctx, "Czas musi być krótszy niż 100 h");
  return seconds;
});

/** Schemat: surowe wartości formularza → `CreateWorkoutCommand`. `today` w formacie `YYYY-MM-DD` (Europe/Warsaw). */
export function createWorkoutSchema(today: string) {
  return z
    .object({
      workoutDate: workoutDateField(today),
      distanceKm: distanceKmField,
      elevationGainM: elevationGainMField,
      duration: durationField,
    })
    .transform(({ workoutDate, distanceKm, elevationGainM, duration }): CreateWorkoutCommand => ({
      workoutDate,
      distanceKm,
      elevationGainM,
      durationSeconds: duration,
    }));
}

/** Wyciąga pola formularza z `FormData`; brakujące lub nietekstowe pola stają się pustymi stringami. */
export function workoutFormValuesFromFormData(form: FormData): WorkoutFormValues {
  const read = (name: (typeof WORKOUT_FORM_FIELDS)[number]) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    workoutDate: read("workoutDate"),
    distanceKm: read("distanceKm"),
    elevationGainM: read("elevationGainM"),
    duration: read("duration"),
  };
}
