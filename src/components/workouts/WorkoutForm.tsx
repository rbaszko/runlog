import { Calendar, Mountain, Plus, Route, Save, Timer } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { useWorkoutForm } from "@/components/hooks/useWorkoutForm";
import type { WorkoutFormValues } from "@/lib/validation/workout";

interface Props {
  /** Dzisiejsza data w Europe/Warsaw (`YYYY-MM-DD`), wyliczona na serwerze. */
  today: string;
  serverError?: string | null;
  /** Wartości edytowanego treningu (S-04); bez nich formularz dodaje nowy trening. */
  initialValues?: WorkoutFormValues;
  /** Adres zapisu; domyślnie dodawanie (`/api/workouts`), przy edycji `/api/workouts/<id>`. */
  action?: string;
}

export default function WorkoutForm({ today, serverError, initialValues, action = "/api/workouts" }: Props) {
  const { values, errors, pending, setField, handleSubmit } = useWorkoutForm(today, initialValues);
  const editing = initialValues !== undefined;

  return (
    <form method="POST" action={action} className="space-y-4" onSubmit={handleSubmit} noValidate>
      <FormField
        id="workoutDate"
        type="date"
        label="Data"
        value={values.workoutDate}
        max={today}
        onChange={(v) => {
          setField("workoutDate", v);
        }}
        error={errors.workoutDate}
        icon={<Calendar className="size-4" />}
      />

      <FormField
        id="distanceKm"
        label="Dystans (km)"
        inputMode="decimal"
        value={values.distanceKm}
        onChange={(v) => {
          setField("distanceKm", v);
        }}
        placeholder="np. 12,5"
        error={errors.distanceKm}
        icon={<Route className="size-4" />}
      />

      <FormField
        id="elevationGainM"
        label="Przewyższenie (m)"
        inputMode="numeric"
        value={values.elevationGainM}
        onChange={(v) => {
          setField("elevationGainM", v);
        }}
        placeholder="np. 650"
        error={errors.elevationGainM}
        icon={<Mountain className="size-4" />}
      />

      <FormField
        id="duration"
        label="Czas (opcjonalnie, h:mm:ss)"
        value={values.duration}
        onChange={(v) => {
          setField("duration", v);
        }}
        placeholder="np. 1:15:00"
        error={errors.duration}
        icon={<Timer className="size-4" />}
      />

      <ServerError message={serverError} />

      <SubmitButton
        pending={pending}
        pendingText="Zapisywanie..."
        icon={editing ? <Save className="size-4" /> : <Plus className="size-4" />}
      >
        {editing ? "Zapisz zmiany" : "Zapisz trening"}
      </SubmitButton>
    </form>
  );
}
