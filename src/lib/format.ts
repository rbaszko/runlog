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

/** Sekundy → `h:mm:ss`; brak czasu → „—”. */
export function formatDuration(seconds: number | null): string {
  if (seconds === null) return "—";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
