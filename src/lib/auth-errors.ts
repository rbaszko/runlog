// Błędy logowania i rejestracji. Trasa API przekierowuje z `?error=<kod>` (authErrorCode), strona tłumaczy kod
// na polski tekst (authErrorMessageForCode). Tekst z adresu nigdy nie trafia na stronę — nieznany kod daje
// komunikat ogólny (zamyka podmianę treści komunikatu przez spreparowany link).

export type AuthAction = "signin" | "signup";

/** Polskie komunikaty dla znanych kodów: kody Supabase Auth (`error.code`) i własne kody tras. */
const MESSAGES_BY_CODE: Record<string, string> = {
  invalid_credentials: "Nieprawidłowy e-mail lub hasło.",
  email_not_confirmed: "Potwierdź adres e-mail, klikając link z wiadomości.",
  weak_password: "Hasło jest za słabe. Wybierz dłuższe lub trudniejsze hasło.",
  over_email_send_rate_limit: "Za dużo prób. Spróbuj ponownie za kilka minut.",
  over_request_rate_limit: "Za dużo prób. Spróbuj ponownie za kilka minut.",
  email_address_invalid: "Ten adres e-mail jest nieprawidłowy.",
  invalid_input: "Sprawdź adres e-mail i hasło.",
};

/** Brak skonfigurowanego Supabase. */
export const AUTH_UNAVAILABLE = "unavailable";
/** Błąd Supabase spoza białej listy (np. istniejący adres przy rejestracji — celowo bez szczegółów). */
export const AUTH_UNKNOWN = "unknown";
/** Niepoprawne dane formularza (walidacja zod w trasie). */
export const AUTH_INVALID_INPUT = "invalid_input";

const FALLBACK: Record<AuthAction, string> = {
  signin: "Nie udało się zalogować. Spróbuj ponownie.",
  // Ten sam komunikat także dla istniejącego adresu, żeby nie zdradzać, czy konto istnieje.
  signup: "Nie udało się założyć konta. Jeśli masz już konto, zaloguj się.",
};

const UNAVAILABLE: Record<AuthAction, string> = {
  signin: "Logowanie jest chwilowo niedostępne.",
  signup: "Rejestracja jest chwilowo niedostępna.",
};

/** Kod do `?error=` dla błędu Supabase Auth; `null` = brak skonfigurowanego Supabase. */
export function authErrorCode(error: { code?: string } | null): string {
  if (error === null) return AUTH_UNAVAILABLE;
  return error.code && Object.hasOwn(MESSAGES_BY_CODE, error.code) ? error.code : AUTH_UNKNOWN;
}

/**
 * Polski komunikat dla kodu z `?error=`. `null` (brak parametru) → brak komunikatu; kod spoza białej listy
 * (także dowolny wstrzyknięty tekst) → komunikat ogólny akcji.
 */
export function authErrorMessageForCode(code: string | null, action: AuthAction): string | null {
  if (code === null || code === "") return null;
  if (code === AUTH_UNAVAILABLE) return UNAVAILABLE[action];
  return Object.hasOwn(MESSAGES_BY_CODE, code) ? MESSAGES_BY_CODE[code] : FALLBACK[action];
}
