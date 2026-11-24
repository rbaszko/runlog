import type { APIRoute, APIContext } from "astro";
import { createClient } from "@/lib/supabase";
import { upsertTargetRace } from "@/lib/services/target-race";
import { todayInAppZone } from "@/lib/dates";
import { createTargetRaceSchema, targetRaceFormValuesFromFormData } from "@/lib/validation/target-race";

export const prerender = false;

const SAVE_FAILED = "Nie udało się zapisać biegu docelowego. Spróbuj ponownie.";

function redirectWithError(context: APIContext, message: string) {
  return context.redirect(`/target-race/edit?error=${encodeURIComponent(message)}`);
}

export const POST: APIRoute = async (context) => {
  const { user } = context.locals;
  if (!user) {
    return context.redirect("/auth/signin");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectWithError(context, SAVE_FAILED);
  }

  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return redirectWithError(context, "Niepoprawne dane formularza.");
  }

  const result = createTargetRaceSchema(todayInAppZone()).safeParse(targetRaceFormValuesFromFormData(form));
  if (!result.success) {
    return redirectWithError(context, result.error.issues[0]?.message ?? "Niepoprawne dane biegu.");
  }

  try {
    await upsertTargetRace(supabase, user.id, result.data);
  } catch (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(error);
    return redirectWithError(context, SAVE_FAILED);
  }

  return context.redirect("/target-race");
};
