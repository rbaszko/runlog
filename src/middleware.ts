import { defineMiddleware } from "astro:middleware";
import { createClient } from "@/lib/supabase";
import { DEFAULT_SIGNED_IN_PATH, isProtectedPath, safeNextPath, withNext } from "@/lib/routes";

/** Strony logowania i rejestracji: zalogowany biegacz nie ma tu czego szukać, idzie do celu. */
const AUTH_FORM_PAGES = ["/auth/signin", "/auth/signup"];

export const onRequest = defineMiddleware(async (context, next) => {
  const supabase = createClient(context.request.headers, context.cookies);

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    context.locals.user = user ?? null;
  } else {
    context.locals.user = null;
  }

  const { pathname, search, searchParams } = context.url;

  // Niezalogowany na chronionej stronie → logowanie z celem powrotu (S-05).
  if (isProtectedPath(pathname) && !context.locals.user) {
    return context.redirect(withNext("/auth/signin", safeNextPath(pathname + search)));
  }

  // Zalogowany na stronie logowania/rejestracji → zwalidowany cel albo strona domyślna.
  if (AUTH_FORM_PAGES.includes(pathname) && context.locals.user) {
    return context.redirect(safeNextPath(searchParams.get("next")) ?? DEFAULT_SIGNED_IN_PATH);
  }

  return next();
});
