import { z } from "zod";
import { addDays } from "@/lib/dates";
import { MAX_DISTANCE_KM, MAX_ELEVATION_GAIN_M } from "@/lib/validation/workout";
import type { UpsertTargetRaceCommand } from "@/types";

// Jedna definicja reguł dla formularza biegu docelowego (wyspa React) i `POST /api/target-race`.
// „Dziś” przychodzi z zewnątrz (fabryka schematu) — zawsze data warszawska wyliczona na serwerze.
// Limity dystansu i przewyższenia są wspólne z treningami (i z ograniczeniami CHECK w migracji).

export const MAX_RACE_NAME_LENGTH = 100;
/** Najdalsza dopuszczalna data biegu: dziś + 1095 dni (~3 lata). */
export const MAX_RACE_DAYS_AHEAD = 1095;

/** Surowe wartości pól formularza — zawsze stringi, tak jak w `FormData`. */
export interface TargetRaceFormValues {
  name: string;
  raceDate: string;
  distanceKm: string;
  elevationGainM: string;
}

export const TARGET_RACE_FORM_FIELDS = ["name", "raceDate", "distanceKm", "elevationGainM"] as const;

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const DECIMAL_PATTERN = /^\d+(?:\.(\d+))?$/;
const INTEGER_PATTERN = /^\d+$/;
const CONTROL_CHAR_PATTERN = /\p{Cc}/u;

/**
 * Komunikaty walidacji pod stałymi kluczami. Formularz (wyspa React) pokazuje tekst z `message`;
 * trasa API przekierowuje z kluczem w `?error=`, a strona tłumaczy go z powrotem przez tę mapę.
 */
export const TARGET_RACE_ERRORS = {
  nameTooLong: `Nazwa biegu może mieć najwyżej ${MAX_RACE_NAME_LENGTH} znaków`,
  nameInvalidChars: "Nazwa biegu zawiera niedozwolone znaki",
  raceDateRequired: "Podaj datę biegu",
  raceDateInvalid: "Podaj poprawną datę",
  raceDateInPast: "Data biegu nie może być z przeszłości",
  raceDateTooFar: "Data biegu może być najwyżej 3 lata naprzód",
  distanceRequired: "Podaj dystans biegu",
  distanceNotNumber: "Podaj dystans jako liczbę, np. 100 lub 42,2",
  distanceTooPrecise: "Dystans może mieć najwyżej 2 miejsca po przecinku",
  distanceNotPositive: "Dystans biegu musi być większy od 0",
  distanceTooLarge: `Dystans biegu nie może przekraczać ${MAX_DISTANCE_KM} km`,
  elevationRequired: "Podaj przewyższenie biegu (0, jeśli trasa jest płaska)",
  elevationNotInteger: "Przewyższenie musi być liczbą całkowitą nie mniejszą niż 0",
  elevationTooLarge: "Przewyższenie nie może przekraczać 30 000 m",
  invalidForm: "Niepoprawne dane formularza.",
  saveFailed: "Nie udało się zapisać biegu docelowego. Spróbuj ponownie.",
} as const;

export type TargetRaceErrorCode = keyof typeof TARGET_RACE_ERRORS;

function fail(ctx: z.RefinementCtx, code: TargetRaceErrorCode): never {
  ctx.addIssue({ code: "custom", message: TARGET_RACE_ERRORS[code], params: { code } });
  return z.NEVER;
}

function isErrorCode(code: unknown): code is TargetRaceErrorCode {
  return typeof code === "string" && Object.hasOwn(TARGET_RACE_ERRORS, code);
}

/** Klucz pierwszego błędu walidacji do `?error=`; brak klucza → `invalidForm`. */
export function targetRaceErrorCode(issues: readonly object[]): TargetRaceErrorCode {
  // Tylko własne błędy (fail) niosą klucz w params; inne typy błędów zod → invalidForm.
  const first = issues[0] as { params?: Record<string, unknown> } | undefined;
  const code = first?.params?.code;
  return isErrorCode(code) ? code : "invalidForm";
}

/**
 * Tekst dla klucza z `?error=`: `null` (brak parametru) → brak komunikatu; nieznany klucz albo dowolny tekst
 * z adresu → „Niepoprawne dane formularza.” (nie fałszywe „nie udało się zapisać”). Tekst z adresu nigdy nie trafia na stronę.
 */
export function targetRaceErrorMessage(code: string | null): string | null {
  if (code === null || code === "") return null;
  return isErrorCode(code) ? TARGET_RACE_ERRORS[code] : TARGET_RACE_ERRORS.invalidForm;
}

const nameField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return null;
  // Jednostki UTF-16: nigdy mniej niż char_length w Postgresie, więc CHECK w bazie nie zostanie przekroczony.
  if (value.length > MAX_RACE_NAME_LENGTH) {
    return fail(ctx, "nameTooLong");
  }
  // Znaki sterujące (np. NUL, którego Postgres `text` nie przyjmuje) — błąd pola zamiast ogólnego błędu zapisu.
  if (CONTROL_CHAR_PATTERN.test(value)) return fail(ctx, "nameInvalidChars");
  return value;
});

function raceDateField(today: string) {
  const latest = addDays(today, MAX_RACE_DAYS_AHEAD);
  return z.string().transform((raw, ctx) => {
    const value = raw.trim();
    if (!value) return fail(ctx, "raceDateRequired");
    // addDays(d, 0) normalizuje datę — dla nieistniejącego dnia (np. 2026-02-30) wynik się różni.
    if (!DATE_PATTERN.test(value) || addDays(value, 0) !== value) return fail(ctx, "raceDateInvalid");
    if (value < today) return fail(ctx, "raceDateInPast");
    if (value > latest) return fail(ctx, "raceDateTooFar");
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

/** Schemat: surowe wartości formularza → `UpsertTargetRaceCommand`. `today` w formacie `YYYY-MM-DD` (Europe/Warsaw). */
export function createTargetRaceSchema(today: string) {
  return z
    .object({
      name: nameField,
      raceDate: raceDateField(today),
      distanceKm: distanceKmField,
      elevationGainM: elevationGainMField,
    })
    .transform(({ name, raceDate, distanceKm, elevationGainM }): UpsertTargetRaceCommand => ({
      name,
      raceDate,
      distanceKm,
      elevationGainM,
    }));
}

/** Wyciąga pola formularza z `FormData`; brakujące lub nietekstowe pola stają się pustymi stringami. */
export function targetRaceFormValuesFromFormData(form: FormData): TargetRaceFormValues {
  const read = (name: (typeof TARGET_RACE_FORM_FIELDS)[number]) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  return {
    name: read("name"),
    raceDate: read("raceDate"),
    distanceKm: read("distanceKm"),
    elevationGainM: read("elevationGainM"),
  };
}
