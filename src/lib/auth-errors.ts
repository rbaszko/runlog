export type AuthAction = "signin" | "signup";

const MESSAGES_BY_CODE: Record<string, string> = {
  invalid_credentials: "Nieprawidłowy e-mail lub hasło.",
  email_not_confirmed: "Potwierdź adres e-mail, klikając link z wiadomości.",
  user_already_exists: "Konto z tym adresem już istnieje.",
  email_exists: "Konto z tym adresem już istnieje.",
  weak_password: "Hasło jest za słabe. Użyj co najmniej 6 znaków.",
  over_email_send_rate_limit: "Za dużo prób. Spróbuj ponownie za kilka minut.",
  over_request_rate_limit: "Za dużo prób. Spróbuj ponownie za kilka minut.",
  email_address_invalid: "Ten adres e-mail jest nieprawidłowy.",
};

const FALLBACK: Record<AuthAction, string> = {
  signin: "Nie udało się zalogować. Spróbuj ponownie.",
  signup: "Nie udało się założyć konta. Spróbuj ponownie.",
};

const UNAVAILABLE: Record<AuthAction, string> = {
  signin: "Logowanie jest chwilowo niedostępne.",
  signup: "Rejestracja jest chwilowo niedostępna.",
};

/**
 * Polski komunikat dla błędu Supabase Auth. Mapuje po stabilnym `code`, nigdy nie zwraca
 * surowego `message` dostawcy. `error === null` oznacza brak skonfigurowanego Supabase.
 */
export function authErrorMessage(error: { code?: string } | null, action: AuthAction): string {
  if (error === null) return UNAVAILABLE[action];
  const known = error.code ? MESSAGES_BY_CODE[error.code] : undefined;
  return known ?? FALLBACK[action];
}
