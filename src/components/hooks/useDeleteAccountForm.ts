import type React from "react";
import { useState } from "react";
import { useSubmitPending } from "@/components/hooks/useSubmitPending";
import { emailMatches } from "@/lib/validation/account";

/**
 * Stan formularza usunięcia konta (S-06): wpisany e-mail i to, czy zgadza się z adresem konta.
 * Ta sama reguła (`emailMatches`) co w `POST /api/account/delete`; serwer sprawdza ją ponownie.
 * `initialFieldError` (np. `emailMismatch` z serwera) znika, gdy biegacz zacznie poprawiać adres.
 */
export function useDeleteAccountForm(accountEmail: string, initialValue = "", initialFieldError?: string | null) {
  const [confirmEmail, setValue] = useState(initialValue);
  const [fieldError, setFieldError] = useState(initialFieldError ?? undefined);
  const { pending, markPending } = useSubmitPending();
  const matches = emailMatches(confirmEmail, accountEmail);

  function setConfirmEmail(value: string) {
    setValue(value);
    if (fieldError) setFieldError(undefined);
  }

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    if (pending || !matches) {
      e.preventDefault();
      return;
    }
    markPending();
  }

  return { confirmEmail, setConfirmEmail, fieldError, matches, pending, handleSubmit };
}
