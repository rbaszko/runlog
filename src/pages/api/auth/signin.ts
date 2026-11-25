import type { APIRoute } from "astro";
import { DEFAULT_SIGNED_IN_PATH, safeNextPath } from "@/lib/routes";
import { authErrorMessage } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = form.get("email") as string;
  const password = form.get("password") as string;
  // Cel powrotu (S-05): tylko przez safeNextPath, nigdy surowa wartość z formularza.
  const next = safeNextPath(form.get("next"));
  const nextParam = next ? `&next=${encodeURIComponent(next)}` : "";

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signin?error=${encodeURIComponent(authErrorMessage(null, "signin"))}${nextParam}`);
  }
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, użytkownik widzi polski komunikat
    console.error("auth signin failed", { code: error.code, status: error.status, message: error.message });
    return context.redirect(`/auth/signin?error=${encodeURIComponent(authErrorMessage(error, "signin"))}${nextParam}`);
  }

  return context.redirect(next ?? DEFAULT_SIGNED_IN_PATH);
};
