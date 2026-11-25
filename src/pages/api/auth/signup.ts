import type { APIRoute } from "astro";
import { authErrorMessage } from "@/lib/auth-errors";
import { safeNextPath, withNext } from "@/lib/routes";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = form.get("email") as string;
  const password = form.get("password") as string;
  // Cel powrotu (S-05) niesiony do potwierdzenia konta i z powrotem do logowania.
  const next = safeNextPath(form.get("next"));
  const nextParam = next ? `&next=${encodeURIComponent(next)}` : "";

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signup?error=${encodeURIComponent(authErrorMessage(null, "signup"))}${nextParam}`);
  }
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, użytkownik widzi polski komunikat
    console.error("auth signup failed", { code: error.code, status: error.status, message: error.message });
    return context.redirect(`/auth/signup?error=${encodeURIComponent(authErrorMessage(error, "signup"))}${nextParam}`);
  }

  return context.redirect(withNext("/auth/confirm-email", next));
};
