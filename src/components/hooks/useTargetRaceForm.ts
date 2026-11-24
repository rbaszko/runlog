import type React from "react";
import { useMemo, useState } from "react";
import { createTargetRaceSchema, type TargetRaceFormValues } from "@/lib/validation/target-race";
import { useSubmitPending } from "@/components/hooks/useSubmitPending";
import { focusFirstInvalidField } from "@/lib/form";

type TargetRaceFormErrors = Partial<Record<keyof TargetRaceFormValues, string>>;

/**
 * Stan i walidacja formularza biegu docelowego; ten sam schemat co `POST /api/target-race`.
 * `initialValues` przychodzą z serwera (aktualny bieg albo puste pola).
 */
export function useTargetRaceForm(today: string, initialValues: TargetRaceFormValues) {
  const schema = useMemo(() => createTargetRaceSchema(today), [today]);
  const [values, setValues] = useState<TargetRaceFormValues>(initialValues);
  const { pending, markPending } = useSubmitPending();
  const [errors, setErrors] = useState<TargetRaceFormErrors>({});

  function setField(field: keyof TargetRaceFormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function validate() {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return true;
    }
    const next: TargetRaceFormErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof TargetRaceFormValues | undefined;
      if (field && !next[field]) next[field] = issue.message;
    }
    setErrors(next);
    return false;
  }

  function handleSubmit(e: React.SubmitEvent<HTMLFormElement>) {
    if (pending) {
      e.preventDefault();
      return;
    }
    if (!validate()) {
      e.preventDefault();
      focusFirstInvalidField(e.currentTarget);
      return;
    }
    markPending();
  }

  return { values, errors, pending, setField, handleSubmit };
}
