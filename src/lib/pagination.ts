// Stronicowanie listy treningów (/workouts). Jedno miejsce na reguły numerów stron i adres powrotu —
// używają go strona listy, nawigacja, strona edycji i trasy akcji. `?page=` z adresu nigdy nie trafia
// dalej jako tekst: zawsze przechodzi przez `parsePageParam`.

/** Liczba treningów na jednej stronie listy. */
export const WORKOUTS_PAGE_SIZE = 4;

// Dodatnia liczba całkowita zapisana dziesiętnie, bez zer wiodących; limit długości chroni przed absurdalnymi numerami.
const PAGE_PATTERN = /^[1-9]\d{0,5}$/;

/** `?page=` → numer strony; brak, pusty, nie-liczba, 0, ujemny, ułamek albo za długi → 1. */
export function parsePageParam(raw: string | null): number {
  if (raw === null || !PAGE_PATTERN.test(raw)) return 1;
  return Number(raw);
}

/** Liczba stron dla `total` pozycji; pusta lista ma jedną (pustą) stronę. */
export function pageCount(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Numer strony przycięty do zakresu `1..count` (numer ponad zakres → ostatnia strona). */
export function clampPage(page: number, count: number): number {
  return Math.min(Math.max(1, page), Math.max(1, count));
}

/**
 * Dokleja numer strony listy do adresu akcji lub strony edycji (`?page=N` albo `&page=N`), żeby po akcji wrócić
 * na tę samą stronę. Strona 1 nie dostaje parametru.
 */
export function withPage(path: string, page: number): string {
  if (page <= 1) return path;
  return `${path}${path.includes("?") ? "&" : "?"}page=${String(page)}`;
}

/**
 * Adres listy treningów na danej stronie, z opcjonalnym kluczem `notice` / `error` (z białej listy, nie tekstem).
 * Strona 1 nie dostaje parametru `page`, więc adresy pierwszej strony są takie jak przed paginacją.
 */
export function workoutsListPath(page: number, params: { notice?: string; error?: string } = {}): string {
  const search = new URLSearchParams();
  if (page > 1) search.set("page", String(page));
  if (params.notice) search.set("notice", params.notice);
  if (params.error) search.set("error", params.error);
  const query = search.toString();
  return query ? `/workouts?${query}` : "/workouts";
}
