/**
 * Domyślna strona zalogowanego biegacza: cel po zalogowaniu, gdy nie ma bezpiecznego `next`,
 * i przekierowanie ze strony startowej `/`.
 */
export const DEFAULT_SIGNED_IN_PATH = "/workouts";

/**
 * Chronione segmenty: niezalogowany trafia z nich na logowanie, a po zalogowaniu może na nie wrócić.
 * Nowa chroniona strona = nowy wpis tutaj (middleware i `safeNextPath` czytają tę samą listę).
 */
export const PROTECTED_ROUTES: readonly string[] = ["/workouts", "/target-race", "/account"];

/** Najdłuższa akceptowana wartość `next` (dłuższa = podejrzana, odrzucamy). */
const MAX_NEXT_LENGTH = 512;
const CONTROL_CHAR_PATTERN = /\p{Cc}/u;
// Baza tylko do parsowania ścieżek względnych; nigdy nie trafia do przekierowania.
const PARSE_BASE = "http://runlog.invalid";

/** Czy ścieżka leży pod chronionym segmentem: `/workouts`, `/workouts/new` — tak; `/workoutsX` — nie. */
export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * Bezpieczny cel powrotu po logowaniu (S-05). Jedyna droga od wartości z adresu lub formularza do `redirect()`.
 * Zwraca znormalizowane `pathname + search` (bez `#`) tylko dla ścieżki wewnętrznej pod chronionym segmentem;
 * dla wszystkiego innego (adres zewnętrzny, `//host`, `\`, znaki kontrolne, `/auth/...`) — `null`.
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length === 0 || raw.length > MAX_NEXT_LENGTH) return null;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || CONTROL_CHAR_PATTERN.test(raw)) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(raw, PARSE_BASE);
  } catch {
    return null;
  }
  // Po normalizacji (np. `/workouts/../auth`) adres musi nadal być naszą chronioną ścieżką.
  if (url.origin !== PARSE_BASE || !isProtectedPath(url.pathname)) return null;
  const path = url.pathname + url.search;
  // Normalizacja koduje znaki spoza ASCII (do ~9× dłużej) — limit obowiązuje też wynik.
  return path.length <= MAX_NEXT_LENGTH ? path : null;
}

/** Ścieżka strony z doklejonym `?next=` (gdy jest cel), np. `/auth/signin?next=%2Ftarget-race`. */
export function withNext(path: string, next: string | null): string {
  return next ? `${path}?next=${encodeURIComponent(next)}` : path;
}
