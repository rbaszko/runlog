import type { APIRoute } from "astro";
import { DEFAULT_SIGNED_IN_PATH, safeNextPath } from "@/lib/routes";
import { AUTH_INVALID_INPUT, authErrorCode } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase";
import { authFormValues, signInSchema } from "@/lib/validation/auth";

export const prerender = false;

export const POST: APIRoute = async (context) => {
  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return context.redirect(`/auth/signin?error=${AUTH_INVALID_INPUT}`);
  }

  // Cel powrotu (S-05): tylko przez safeNextPath, nigdy surowa wartość z formularza.
  const next = safeNextPath(form.get("next"));
  const nextParam = next ? `&next=${encodeURIComponent(next)}` : "";
  // ?error= niesie kod; strona tłumaczy go przez białą listę (authErrorMessageForCode).
  const redirectWithError = (code: string) => context.redirect(`/auth/signin?error=${code}${nextParam}`);

  const input = signInSchema.safeParse(authFormValues(form));
  if (!input.success) {
    return redirectWithError(AUTH_INVALID_INPUT);
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectWithError(authErrorCode(null));
  }
  const { error } = await supabase.auth.signInWithPassword(input.data);

  if (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, użytkownik widzi polski komunikat
    console.error("auth signin failed", { code: error.code, status: error.status, message: error.message });
    return redirectWithError(authErrorCode(error));
  }

  return context.redirect(next ?? DEFAULT_SIGNED_IN_PATH);
};
