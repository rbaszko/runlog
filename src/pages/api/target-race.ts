import type { APIRoute, APIContext } from "astro";
import { createClient } from "@/lib/supabase";
import { upsertTargetRace } from "@/lib/services/target-race";
import { todayInAppZone } from "@/lib/dates";
import {
  createTargetRaceSchema,
  targetRaceFormValuesFromFormData,
  targetRaceErrorCode,
} from "@/lib/validation/target-race";

export const prerender = false;

// ?error= niesie klucz komunikatu (biała lista), nigdy tekst — strona tłumaczy go przez targetRaceErrorMessage.
function redirectWithError(context: APIContext, code: string) {
  return context.redirect(`/target-race/edit?error=${code}`);
}

export const POST: APIRoute = async (context) => {
  const { user } = context.locals;
  if (!user) {
    return context.redirect("/auth/signin");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectWithError(context, "saveFailed");
  }

  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return redirectWithError(context, "invalidForm");
  }

  const result = createTargetRaceSchema(todayInAppZone()).safeParse(targetRaceFormValuesFromFormData(form));
  if (!result.success) {
    return redirectWithError(context, targetRaceErrorCode(result.error.issues));
  }

  try {
    await upsertTargetRace(supabase, user.id, result.data);
  } catch (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(error);
    return redirectWithError(context, "saveFailed");
  }

  return context.redirect("/target-race");
};
