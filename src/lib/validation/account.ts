import { z } from "zod";

// Usunięcie konta (S-06): jedna reguła potwierdzenia dla formularza (wyspa React) i `POST /api/account/delete`.
// Biegacz potwierdza decyzję, wpisując adres e-mail swojego konta.

/** Pola formularza usunięcia konta; zgodność adresu sprawdza `emailMatches` z e-mailem z sesji. */
export const deleteAccountSchema = z.object({ confirmEmail: z.string() });

/**
 * Komunikaty pod stałymi kluczami. Trasa API przekierowuje z kluczem w `?error=`, a strona tłumaczy go
 * z powrotem przez tę mapę — tekst z adresu nigdy nie trafia na stronę.
 */
export const ACCOUNT_ERRORS = {
  emailMismatch: "Wpisany e-mail nie zgadza się z adresem Twojego konta.",
  deleteFailed: "Nie udało się usunąć konta. Spróbuj ponownie.",
} as const;

export type AccountErrorCode = keyof typeof ACCOUNT_ERRORS;

function isErrorCode(code: unknown): code is AccountErrorCode {
  return typeof code === "string" && Object.hasOwn(ACCOUNT_ERRORS, code);
}

/** Tekst dla klucza z `?error=`: brak parametru → `null`; nieznany klucz albo dowolny tekst → ogólny `deleteFailed`. */
export function accountErrorMessage(code: string | null): string | null {
  if (code === null || code === "") return null;
  return isErrorCode(code) ? ACCOUNT_ERRORS[code] : ACCOUNT_ERRORS.deleteFailed;
}

/** Czy wpisany adres to e-mail konta: bez spacji na brzegach i bez rozróżniania wielkości liter; pusty → `false`. */
export function emailMatches(typed: string, accountEmail: string): boolean {
  const normalizedTyped = typed.trim().toLowerCase();
  const normalizedAccount = accountEmail.trim().toLowerCase();
  return normalizedTyped !== "" && normalizedTyped === normalizedAccount;
}
