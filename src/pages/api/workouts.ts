import type { APIRoute, APIContext } from "astro";
import { createClient } from "@/lib/supabase";
import { createWorkout } from "@/lib/services/workouts";
import { todayInAppZone } from "@/lib/dates";
import { createWorkoutSchema, workoutFormValuesFromFormData, workoutErrorCode } from "@/lib/validation/workout";

export const prerender = false;

// ?error= niesie klucz komunikatu (biała lista), nigdy tekst — strona tłumaczy go przez workoutErrorMessage.
function redirectWithError(context: APIContext, code: string) {
  return context.redirect(`/workouts/new?error=${code}`);
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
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

  const result = createWorkoutSchema(todayInAppZone()).safeParse(workoutFormValuesFromFormData(form));
  if (!result.success) {
    return redirectWithError(context, workoutErrorCode(result.error.issues));
  }

  try {
    await createWorkout(supabase, result.data);
  } catch (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(error);
    return redirectWithError(context, "saveFailed");
  }

  return context.redirect("/workouts");
};
