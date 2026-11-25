import type { APIRoute } from "astro";
import { AUTH_INVALID_INPUT, authErrorCode } from "@/lib/auth-errors";
import { safeNextPath, withNext } from "@/lib/routes";
import { createClient } from "@/lib/supabase";
import { authFormValues, signUpSchema } from "@/lib/validation/auth";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return context.redirect(`/auth/signup?error=${AUTH_INVALID_INPUT}`);
  }

  // Cel powrotu (S-05) niesiony do potwierdzenia konta i z powrotem do logowania.
  const next = safeNextPath(form.get("next"));
  const nextParam = next ? `&next=${encodeURIComponent(next)}` : "";
  // ?error= niesie kod; strona tłumaczy go przez białą listę (authErrorMessageForCode).
  const redirectWithError = (code: string) => context.redirect(`/auth/signup?error=${code}${nextParam}`);

  const input = signUpSchema.safeParse(authFormValues(form));
  if (!input.success) {
    return redirectWithError(AUTH_INVALID_INPUT);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectWithError(authErrorCode(null));
  }
  const { error } = await supabase.auth.signUp(input.data);

  if (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, użytkownik widzi polski komunikat
    console.error("auth signup failed", { code: error.code, status: error.status, message: error.message });
    return redirectWithError(authErrorCode(error));
  }

  return context.redirect(withNext("/auth/confirm-email", next));
};
