import type { APIRoute, APIContext } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { updateWorkout } from "@/lib/services/workouts";
import { todayInAppZone } from "@/lib/dates";
import { parsePageParam, withPage, workoutsListPath } from "@/lib/pagination";
import { createWorkoutSchema, workoutFormValuesFromFormData, workoutErrorCode } from "@/lib/validation/workout";
import type { Workout } from "@/types";

export const prerender = false;

// ?error= niesie klucz komunikatu (biała lista), nigdy tekst — strona tłumaczy go przez workoutErrorMessage.
// Niepoprawne id, nieistniejący i cudzy trening dają ten sam `notFound` — trasa nie ujawnia, czy trening istnieje.
// ?page= (strona listy, z której przyszła edycja) zawsze przez parsePageParam — surowy tekst nie trafia do Location.
function listPage(context: APIContext) {
  return parsePageParam(context.url.searchParams.get("page"));
}

function redirectToListWithError(context: APIContext, code: string) {
  return context.redirect(workoutsListPath(listPage(context), { error: code }));
}

function redirectToEditWithError(context: APIContext, id: string, code: string) {
  return context.redirect(withPage(`/workouts/${id}/edit?error=${code}`, listPage(context)));
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return context.redirect("/auth/signin");
  }

  const idResult = z.uuid().safeParse(context.params.id);
  if (!idResult.success) {
    return redirectToListWithError(context, "notFound");
  }
  const id = idResult.data;

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectToEditWithError(context, id, "saveFailed");
  }

  let form: FormData;
  try {
    form = await context.request.formData();
  } catch {
    return redirectToEditWithError(context, id, "invalidForm");
  }

  const result = createWorkoutSchema(todayInAppZone()).safeParse(workoutFormValuesFromFormData(form));
  if (!result.success) {
    return redirectToEditWithError(context, id, workoutErrorCode(result.error.issues));
  }

  let updated: Workout | null;
  try {
    updated = await updateWorkout(supabase, id, result.data);
  } catch (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(error);
    return redirectToEditWithError(context, id, "saveFailed");
  }

  if (!updated) {
    return redirectToListWithError(context, "notFound");
  }
  return context.redirect(workoutsListPath(listPage(context), { notice: "updated" }));
};
