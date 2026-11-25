import type { APIRoute, APIContext } from "astro";
import { z } from "zod";
import { createClient } from "@/lib/supabase";
import { deleteWorkout } from "@/lib/services/workouts";
import { parsePageParam, workoutsListPath } from "@/lib/pagination";

export const prerender = false;

// ?error= niesie klucz komunikatu (biała lista), nigdy tekst — strona tłumaczy go przez workoutErrorMessage.
// Niepoprawne id, nieistniejący i cudzy trening dają ten sam `notFound` — trasa nie ujawnia, czy trening istnieje.
// ?page= (strona listy, z której przyszło usunięcie) zawsze przez parsePageParam — surowy tekst nie trafia do Location.
// Za duży numer (np. po usunięciu jedynego treningu z ostatniej strony) przycina dopiero lista.
function listPage(context: APIContext) {
  return parsePageParam(context.url.searchParams.get("page"));
}

function redirectWithError(context: APIContext, code: string) {
  return context.redirect(workoutsListPath(listPage(context), { error: code }));
}

export const POST: APIRoute = async (context) => {
  if (!context.locals.user) {
    return context.redirect("/auth/signin");
  }

  const idResult = z.uuid().safeParse(context.params.id);
  if (!idResult.success) {
    return redirectWithError(context, "notFound");
  }

  const supabase = createClient(context.request.headers, context.cookies);
  if (!supabase) {
    return redirectWithError(context, "deleteFailed");
  }

  let deleted: boolean;
  try {
    deleted = await deleteWorkout(supabase, idResult.data);
  } catch (error) {
    // eslint-disable-next-line no-console -- szczegóły trafiają do logów Workers, biegacz widzi ogólny komunikat
    console.error(error);
    return redirectWithError(context, "deleteFailed");
  }

  if (!deleted) {
    return redirectWithError(context, "notFound");
  }
  return context.redirect(workoutsListPath(listPage(context), { notice: "deleted" }));
};
