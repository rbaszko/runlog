// Formatowanie wartości treningów do wyświetlenia (pl-PL). Reużywane na liście (S-01) i przy edycji (S-04).

const dateFormatter = new Intl.DateTimeFormat("pl-PL", {
  day: "numeric",
  month: "short",
  year: "numeric",
  // Data kalendarzowa jest budowana jako północ UTC, więc formatujemy w UTC — nigdy w strefie procesu.
  timeZone: "UTC",
});

const distanceFormatter = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 2 });
const integerFormatter = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 0 });

/** `2026-11-23` → „23 lis 2026”. */
export function formatWorkoutDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return dateFormatter.format(new Date(Date.UTC(year, month - 1, day)));
}

/** `12.5` → „12,5 km”. */
export function formatDistance(km: number): string {
  return `${distanceFormatter.format(km)} km`;
}

/** `650` → „650 m D+”. */
export function formatElevation(meters: number): string {
  return `${integerFormatter.format(meters)} m D+`;
}

/** Dni do startu → „dziś” / „za 1 dzień” / „za N dni”; `null` dla daty, która już minęła. */
export function formatDaysUntil(days: number): string | null {
  if (days < 0) return null;
  if (days === 0) return "dziś";
  if (days === 1) return "za 1 dzień";
  return `za ${integerFormatter.format(days)} dni`;
}

const DURATION_PATTERN = /^(?:(\d+):)?(\d{1,2}):(\d{2})$/;

/**
 * Odwrotność `formatDuration`: `h:mm:ss` lub `mm:ss` → sekundy.
 * Zwraca `null` dla niepoprawnego formatu albo minut/sekund ≥ 60 (np. `1:75:00`).
 */
export function parseDuration(value: string): number | null {
  const match = DURATION_PATTERN.exec(value.trim());
  if (!match) return null;
  const [, hours = "0", minutes, seconds] = match;
  const h = Number(hours);
  const m = Number(minutes);
  const s = Number(seconds);
  if (m >= 60 || s >= 60) return null;
  return h * 3600 + m * 60 + s;
}

/** Sekundy → `h:mm:ss`; brak czasu → „—”. */
export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
