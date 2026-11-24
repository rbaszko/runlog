import { useEffect, useRef, useState } from "react";

/** Po tym czasie przycisk odblokowuje się sam, gdy nawigacja po POST nie nastąpiła (Esc, Stop, zerwane żądanie). */
const PENDING_SAFETY_RESET_MS = 15_000;

/**
 * Flaga „formularz w trakcie wysyłania” dla formularzy z natywnym POST (`action` jako URL).
 * Hook statusu formularza z react-dom (React 19) śledzi tylko akcje-funkcje, więc tutaj nie działa.
 *
 * `markPending()` wołamy w `onSubmit` po udanej walidacji, bez `preventDefault`. Flaga wraca na `false`:
 * - przy powrocie przyciskiem Wstecz z bfcache (`pageshow` z `persisted`),
 * - awaryjnie po `PENDING_SAFETY_RESET_MS`, gdy biegacz przerwał wysyłkę i strona została.
 */
export function useSubmitPending() {
  const [pending, setPending] = useState(false);
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function clearResetTimer() {
    clearTimeout(resetTimer.current);
    resetTimer.current = undefined;
  }

  useEffect(() => {
    function handlePageShow(event: PageTransitionEvent) {
      if (!event.persisted) return;
      clearResetTimer();
      setPending(false);
    }
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pageshow", handlePageShow);
      clearResetTimer();
    };
  }, []);

  function markPending() {
    setPending(true);
    clearResetTimer();
    resetTimer.current = setTimeout(() => {
      resetTimer.current = undefined;
      setPending(false);
    }, PENDING_SAFETY_RESET_MS);
  }

  return { pending, markPending };
}
