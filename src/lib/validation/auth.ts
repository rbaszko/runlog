import { z } from "zod";

// Walidacja formularzy logowania i rejestracji po stronie trasy API (twarda reguła: wejście tras przez zod).
// Te same progi co walidacja w formularzach (SignInForm, SignUpForm).

/** Minimalna długość hasła przy rejestracji (zgodna z `minimum_password_length` w supabase/config.toml). */
export const MIN_PASSWORD_LENGTH = 6;
/** Górny limit e-maila: RFC 5321. */
const MAX_EMAIL_LENGTH = 254;
/** bcrypt (Supabase) przyjmuje najwyżej 72 bajty hasła — liczymy bajty UTF-8, nie znaki (ą, ę = 2 bajty). */
export const MAX_PASSWORD_BYTES = 72;

/** Czy hasło przekracza limit bcrypt (wspólne dla formularzy i trasy). */
export function isPasswordTooLong(password: string): boolean {
  return new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES;
}

const passwordWithinLimit = (password: string) => !isPasswordTooLong(password);

export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const email = z.string().trim().min(1).max(MAX_EMAIL_LENGTH).regex(EMAIL_PATTERN);

export const signInSchema = z.object({
  email,
  password: z.string().min(1).refine(passwordWithinLimit),
});

export const signUpSchema = z.object({
  email,
  password: z.string().min(MIN_PASSWORD_LENGTH).refine(passwordWithinLimit),
});

/** Pola `email` i `password` z `FormData` jako stringi (brak pola lub plik → pusty string). */
export function authFormValues(form: FormData): { email: string; password: string } {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  return { email: text("email"), password: text("password") };
}
