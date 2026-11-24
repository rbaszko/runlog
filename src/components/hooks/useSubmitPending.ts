import { useEffect, useState } from "react";

/**
 * Flaga „formularz w trakcie wysyłania” dla formularzy z natywnym POST (`action` jako URL).
 * Hook statusu formularza z react-dom (React 19) śledzi tylko akcje-funkcje, więc tutaj nie działa.
 *
 * `markPending()` wołamy w `onSubmit` po udanej walidacji, bez `preventDefault`. Przy powrocie
 * przyciskiem Wstecz strona może wrócić z bfcache z `pending === true`, dlatego `pageshow`
 * z `persisted` resetuje flagę.
 */
export function useSubmitPending() {
  const [pending, setPending] = useState(false);

  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (event.persisted) setPending(false);
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  function markPending() {
    setPending(true);
  }

  return { pending, markPending };
}
