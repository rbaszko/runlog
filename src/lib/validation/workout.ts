import { z } from "zod";
import { addDays } from "@/lib/dates";
import { parseDuration } from "@/lib/format";
import type { CreateWorkoutCommand } from "@/types";

// Jedna definicja reguł dla formularza (wyspa React), `POST /api/workouts` i `POST /api/workouts/[id]`.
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

/**
 * Komunikaty walidacji pod stałymi kluczami. Formularz (wyspa React) pokazuje tekst z `message`;
 * trasa API przekierowuje z kluczem w `?error=`, a strona tłumaczy go z powrotem przez tę mapę.
 */
export const WORKOUT_ERRORS = {
  dateRequired: "Podaj datę treningu",
  dateInvalid: "Podaj poprawną datę",
  dateTooEarly: "Data nie może być wcześniejsza niż 1 stycznia 2000",
  dateInFuture: "Data nie może być z przyszłości",
  distanceRequired: "Podaj dystans",
  distanceNotNumber: "Podaj dystans jako liczbę, np. 12,5",
  distanceTooPrecise: "Dystans może mieć najwyżej 2 miejsca po przecinku",
  distanceNotPositive: "Dystans musi być większy od 0",
  distanceTooLarge: `Dystans nie może przekraczać ${MAX_DISTANCE_KM} km`,
  elevationRequired: "Podaj przewyższenie (0, jeśli było płasko)",
  elevationNotInteger: "Przewyższenie musi być liczbą całkowitą nie mniejszą niż 0",
  elevationTooLarge: "Przewyższenie nie może przekraczać 30 000 m",
  durationInvalid: "Podaj czas w formacie h:mm:ss lub mm:ss",
  durationNotPositive: "Czas musi być dłuższy niż 0",
  durationTooLong: "Czas musi być krótszy niż 100 h",
  invalidForm: "Niepoprawne dane formularza.",
  saveFailed: "Nie udało się zapisać treningu. Spróbuj ponownie.",
  notFound: "Nie znaleziono treningu.",
  deleteFailed: "Nie udało się usunąć treningu. Spróbuj ponownie.",
} as const;

export type WorkoutErrorCode = keyof typeof WORKOUT_ERRORS;

function fail(ctx: z.RefinementCtx, code: WorkoutErrorCode): never {
  ctx.addIssue({ code: "custom", message: WORKOUT_ERRORS[code], params: { code } });
  return z.NEVER;
}

function isErrorCode(code: unknown): code is WorkoutErrorCode {
  return typeof code === "string" && Object.hasOwn(WORKOUT_ERRORS, code);
}

/** Klucz pierwszego błędu walidacji do `?error=`; brak klucza → `invalidForm`. */
export function workoutErrorCode(issues: readonly object[]): WorkoutErrorCode {
  // Tylko własne błędy (fail) niosą klucz w params; inne typy błędów zod → invalidForm.
  const first = issues[0] as { params?: Record<string, unknown> } | undefined;
  const code = first?.params?.code;
  return isErrorCode(code) ? code : "invalidForm";
}

/**
 * Tekst dla klucza z `?error=`: `null` (brak parametru) → brak komunikatu; nieznany klucz albo dowolny tekst
 * z adresu → „Niepoprawne dane formularza.” (nie fałszywe „nie udało się zapisać”). Tekst z adresu nigdy nie trafia na stronę.
 */
export function workoutErrorMessage(code: string | null): string | null {
  if (code === null || code === "") return null;
  return isErrorCode(code) ? WORKOUT_ERRORS[code] : WORKOUT_ERRORS.invalidForm;
}

function workoutDateField(today: string) {
  return z.string().transform((raw, ctx) => {
    const value = raw.trim();
    if (!value) return fail(ctx, "dateRequired");
    // addDays(d, 0) normalizuje datę — dla nieistniejącego dnia (np. 2026-02-30) wynik się różni.
    if (!DATE_PATTERN.test(value) || addDays(value, 0) !== value) return fail(ctx, "dateInvalid");
    if (value < MIN_WORKOUT_DATE) return fail(ctx, "dateTooEarly");
    if (value > today) return fail(ctx, "dateInFuture");
    return value;
  });
}

const distanceKmField = z.string().transform((raw, ctx) => {
  const value = raw.trim().replace(",", ".");
  if (!value) return fail(ctx, "distanceRequired");
  const match = DECIMAL_PATTERN.exec(value);
  if (!match) return fail(ctx, "distanceNotNumber");
  if (match[1] && match[1].length > 2) return fail(ctx, "distanceTooPrecise");
  const km = Number(value);
  if (km <= 0) return fail(ctx, "distanceNotPositive");
  if (km > MAX_DISTANCE_KM) return fail(ctx, "distanceTooLarge");
  return km;
});

const elevationGainMField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return fail(ctx, "elevationRequired");
  if (!INTEGER_PATTERN.test(value)) return fail(ctx, "elevationNotInteger");
  const meters = Number(value);
  if (meters > MAX_ELEVATION_GAIN_M) return fail(ctx, "elevationTooLarge");
  return meters;
});

const durationField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return null;
  const seconds = parseDuration(value);
  if (seconds === null) return fail(ctx, "durationInvalid");
  if (seconds <= 0) return fail(ctx, "durationNotPositive");
  if (seconds >= MAX_DURATION_SECONDS) return fail(ctx, "durationTooLong");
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
