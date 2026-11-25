import type { APIRoute } from "astro";
import { authErrorMessage } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase";

export const POST: APIRoute = async (context) => {
  const form = await context.request.formData();
  const email = form.get("email") as string;
  const password = form.get("password") as string;

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return context.redirect(`/auth/signup?error=${encodeURIComponent(authErrorMessage(null, "signup"))}`);
  }
  const { error } = await supabase.auth.signUp({ email, password });

  if (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, użytkownik widzi polski komunikat
    console.error("auth signup failed", { code: error.code, status: error.status, message: error.message });
    return context.redirect(`/auth/signup?error=${encodeURIComponent(authErrorMessage(error, "signup"))}`);
  }

  return context.redirect("/auth/confirm-email");
};
