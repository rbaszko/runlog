import type React from "react";
import { useMemo, useState } from "react";
import { createWorkoutSchema, type WorkoutFormValues } from "@/lib/validation/workout";
import { useSubmitPending } from "@/components/hooks/useSubmitPending";
import { focusFirstInvalidField } from "@/lib/form";

type WorkoutFormErrors = Partial<Record<keyof WorkoutFormValues, string>>;

/**
 * Stan i walidacja formularza treningu; ten sam schemat co `POST /api/workouts` i `POST /api/workouts/[id]`.
 * `initialValues` przychodzą z serwera przy edycji (S-04); przy dodawaniu puste pola z dzisiejszą datą.
 */
export function useWorkoutForm(today: string, initialValues?: WorkoutFormValues) {
  const schema = useMemo(() => createWorkoutSchema(today), [today]);
  const [values, setValues] = useState<WorkoutFormValues>(
    initialValues ?? {
      workoutDate: today,
      distanceKm: "",
      elevationGainM: "",
      duration: "",
    },
  );
  const { pending, markPending } = useSubmitPending();
  const [errors, setErrors] = useState<WorkoutFormErrors>({});

  function setField(field: keyof WorkoutFormValues, value: string) {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  }

  function validate() {
    const result = schema.safeParse(values);
    if (result.success) {
      setErrors({});
      return true;
    }
    const next: WorkoutFormErrors = {};
    for (const issue of result.error.issues) {
      const field = issue.path[0] as keyof WorkoutFormValues | undefined;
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
