import { useEffect, useRef, useState } from "react";

/**
 * Dwa kroki potwierdzenia w miejscu (S-04, usuwanie treningu).
 * Po przejściu do potwierdzenia fokus trafia na przycisk potwierdzenia, po „Anuluj” wraca na przycisk startowy.
 * Przy pierwszym renderze fokus się nie przesuwa.
 */
export function useConfirmStep(initialConfirming = false) {
  const [confirming, setConfirming] = useState(initialConfirming);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const changed = useRef(false);

  useEffect(() => {
    if (!changed.current) return;
    (confirming ? confirmRef : triggerRef).current?.focus();
  }, [confirming]);

  function start() {
    changed.current = true;
    setConfirming(true);
  }

  function cancel() {
    changed.current = true;
    setConfirming(false);
  }

  return { confirming, start, cancel, triggerRef, confirmRef };
}
