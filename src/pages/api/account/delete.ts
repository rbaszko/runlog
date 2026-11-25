import type { APIRoute, APIContext } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { emailMatches, type AccountErrorCode } from "@/lib/validation/account";

export const prerender = false;

// ?error= niesie klucz komunikatu (biała lista), nigdy tekst — strona /account tłumaczy go przez accountErrorMessage.
function redirectWithError(context: APIContext, code: AccountErrorCode) {
  return context.redirect(`/account?error=${code}`);
}

const deleteAccountSchema = z.object({ confirmEmail: z.string() });

/**
 * Usunięcie konta (S-06): biegacz potwierdza e-mailem swojego konta, funkcja `delete_own_account()` usuwa go
 * z auth.users (dane znikają kaskadą), sesja jest czyszczona lokalnie, a biegacz trafia na `/` z komunikatem.
 */
export const POST: APIRoute = async (context) => {
  const { user } = context.locals;
  if (!user) {
    return context.redirect("/auth/signin");
  }

  let formData: FormData;
  try {
    formData = await context.request.formData();
  } catch {
    return redirectWithError(context, "emailMismatch");
  }
  const parsed = deleteAccountSchema.safeParse({ confirmEmail: formData.get("confirmEmail") ?? "" });
  if (!parsed.success || !user.email || !emailMatches(parsed.data.confirmEmail, user.email)) {
    return redirectWithError(context, "emailMismatch");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectWithError(context, "deleteFailed");
  }

  const { error } = await supabase.rpc("delete_own_account");
  if (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(`delete_own_account failed: ${error.message}`);
    return redirectWithError(context, "deleteFailed");
  }

  // Konto już nie istnieje: scope "local" tylko czyści ciasteczka sesji, bez wywołania serwera auth
  // z tokenem usuniętego użytkownika. Błąd wylogowania nie cofa udanego usunięcia.
  const { error: signOutError } = await supabase.auth.signOut({ scope: "local" });
  if (signOutError) {
    // eslint-disable-next-line no-console -- konto usunięte; logujemy tylko problem z czyszczeniem sesji
    console.error(`signOut after account deletion failed: ${signOutError.message}`);
  }
  return context.redirect("/?notice=accountDeleted");
};
