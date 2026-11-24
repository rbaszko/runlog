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

function fail(ctx: z.RefinementCtx, message: string): never {
  ctx.addIssue({ code: "custom", message });
  return z.NEVER;
}

const nameField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return null;
  // Jednostki UTF-16: nigdy mniej niż char_length w Postgresie, więc CHECK w bazie nie zostanie przekroczony.
  if (value.length > MAX_RACE_NAME_LENGTH) {
    return fail(ctx, `Nazwa biegu może mieć najwyżej ${MAX_RACE_NAME_LENGTH} znaków`);
  }
  // Znaki sterujące (np. NUL, którego Postgres `text` nie przyjmuje) — błąd pola zamiast ogólnego błędu zapisu.
  if (CONTROL_CHAR_PATTERN.test(value)) return fail(ctx, "Nazwa biegu zawiera niedozwolone znaki");
  return value;
});

function raceDateField(today: string) {
  const latest = addDays(today, MAX_RACE_DAYS_AHEAD);
  return z.string().transform((raw, ctx) => {
    const value = raw.trim();
    if (!value) return fail(ctx, "Podaj datę biegu");
    // addDays(d, 0) normalizuje datę — dla nieistniejącego dnia (np. 2026-02-30) wynik się różni.
    if (!DATE_PATTERN.test(value) || addDays(value, 0) !== value) return fail(ctx, "Podaj poprawną datę");
    if (value < today) return fail(ctx, "Data biegu nie może być z przeszłości");
    if (value > latest) return fail(ctx, "Data biegu może być najwyżej 3 lata naprzód");
    return value;
  });
}

const distanceKmField = z.string().transform((raw, ctx) => {
  const value = raw.trim().replace(",", ".");
  if (!value) return fail(ctx, "Podaj dystans biegu");
  const match = DECIMAL_PATTERN.exec(value);
  if (!match) return fail(ctx, "Podaj dystans jako liczbę, np. 100 lub 42,2");
  if (match[1] && match[1].length > 2) return fail(ctx, "Dystans może mieć najwyżej 2 miejsca po przecinku");
  const km = Number(value);
  if (km <= 0) return fail(ctx, "Dystans biegu musi być większy od 0");
  if (km > MAX_DISTANCE_KM) return fail(ctx, `Dystans biegu nie może przekraczać ${MAX_DISTANCE_KM} km`);
  return km;
});

const elevationGainMField = z.string().transform((raw, ctx) => {
  const value = raw.trim();
  if (!value) return fail(ctx, "Podaj przewyższenie biegu (0, jeśli trasa jest płaska)");
  if (!INTEGER_PATTERN.test(value)) return fail(ctx, "Przewyższenie musi być liczbą całkowitą nie mniejszą niż 0");
  const meters = Number(value);
  if (meters > MAX_ELEVATION_GAIN_M) return fail(ctx, "Przewyższenie nie może przekraczać 30 000 m");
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
