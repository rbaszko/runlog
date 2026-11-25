import { z } from "zod";

// Walidacja formularzy logowania i rejestracji po stronie trasy API (twarda reguła: wejście tras przez zod).
// Te same progi co walidacja w formularzach (SignInForm, SignUpForm).

/** Minimalna długość hasła przy rejestracji (zgodna z `minimum_password_length` w supabase/config.toml). */
export const MIN_PASSWORD_LENGTH = 6;
/** Górne limity: RFC 5321 dla e-maila, bcrypt (Supabase) przycina hasła powyżej 72 bajtów. */
const MAX_EMAIL_LENGTH = 254;
const MAX_PASSWORD_LENGTH = 72;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const email = z.string().trim().min(1).max(MAX_EMAIL_LENGTH).regex(EMAIL_PATTERN);

export const signInSchema = z.object({
  email,
  password: z.string().min(1).max(MAX_PASSWORD_LENGTH),
});

export const signUpSchema = z.object({
  email,
  password: z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH),
});

/** Pola `email` i `password` z `FormData` jako stringi (brak pola lub plik → pusty string). */
export function authFormValues(form: FormData): { email: string; password: string } {
  const text = (name: string) => {
    const value = form.get(name);
    return typeof value === "string" ? value : "";
  };
  return { email: text("email"), password: text("password") };
}
