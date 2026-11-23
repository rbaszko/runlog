import type { APIRoute, APIContext } from "astro";
import { createClient } from "@/lib/supabase";
import { createWorkout } from "@/lib/services/workouts";
import { todayInAppZone } from "@/lib/dates";
import { createWorkoutSchema, workoutFormValuesFromFormData } from "@/lib/validation/workout";

export const prerender = false;

const SAVE_FAILED = "Nie udało się zapisać treningu. Spróbuj ponownie.";

function redirectWithError(context: APIContext, message: string) {
  return context.redirect(`/workouts/new?error=${encodeURIComponent(message)}`);
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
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

  const result = createWorkoutSchema(todayInAppZone()).safeParse(workoutFormValuesFromFormData(form));
  if (!result.success) {
    return redirectWithError(context, result.error.issues[0]?.message ?? "Niepoprawne dane treningu.");
  }

  try {
    await createWorkout(supabase, result.data);
  } catch (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(error);
    return redirectWithError(context, SAVE_FAILED);
  }

  return context.redirect("/workouts");
};
