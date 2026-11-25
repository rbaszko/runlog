// Daty kalendarzowe RunLog. Jedno źródło prawdy dla „dziś” i okna oceny gotowości (S-01, S-03).
// Wszystkie daty to stringi ISO `YYYY-MM-DD`; arytmetyka na Date.UTC, więc zmiana czasu nie przesuwa granic.

export const APP_TIME_ZONE = "Europe/Warsaw";
export const SCORING_WINDOW_DAYS = 84;

const MS_PER_DAY = 86_400_000;

const appDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Dzisiejsza data kalendarzowa w strefie aplikacji (Europe/Warsaw), `YYYY-MM-DD`. */
export function todayInAppZone(now: Date = new Date()): string {
  const parts = appDateFormatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Przesuwa datę kalendarzową `YYYY-MM-DD` o `days` dni (ujemne wstecz). */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day) + days * MS_PER_DAY);
  return shifted.toISOString().slice(0, 10);
}

/** Liczba dni kalendarzowych od `from` do `to` (ujemna, gdy `to` jest wcześniej). Np. dni do startu biegu. */
export function daysBetween(from: string, to: string): number {
  const toUtc = (date: string) => {
    const [year, month, day] = date.split("-").map(Number);
    return Date.UTC(year, month - 1, day);
  };
  return Math.round((toUtc(to) - toUtc(from)) / MS_PER_DAY);
}

/** Pierwszy dzień okna oceny: `today − 83` (okno obejmuje 84 dni włącznie z dziś). */
export function scoringWindowStart(today: string): string {
  return addDays(today, -(SCORING_WINDOW_DAYS - 1));
}

/** Czy trening z danego dnia liczy się do oceny gotowości: `start ≤ workoutDate ≤ today`. */
export function isCountedTowardScore(workoutDate: string, today: string): boolean {
  return workoutDate >= scoringWindowStart(today) && workoutDate <= today;
}

/** Liczba tygodni (7-dniowych bloków) w oknie oceny. */
export const SCORING_WEEKS = SCORING_WINDOW_DAYS / 7;

/**
 * Numer 7-dniowego bloku okna oceny, liczonego wstecz od dziś: 0 = [dziś − 6, dziś], 1 = [dziś − 13, dziś − 7], …, 11.
 * `null` dla dat spoza okna.
 */
export function scoringWeekIndex(workoutDate: string, today: string): number | null {
  if (!isCountedTowardScore(workoutDate, today)) return null;
  return Math.floor(daysBetween(workoutDate, today) / 7);
}
