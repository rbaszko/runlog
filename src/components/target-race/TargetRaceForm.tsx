import { Calendar, Flag, Mountain, Route, Save } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { useTargetRaceForm } from "@/components/hooks/useTargetRaceForm";
import type { TargetRaceFormValues } from "@/lib/validation/target-race";

interface Props {
  /** Dzisiejsza data w Europe/Warsaw (`YYYY-MM-DD`), wyliczona na serwerze. */
  today: string;
  /** Aktualny bieg docelowy jako wartości formularza albo puste pola. */
  initialValues: TargetRaceFormValues;
  serverError?: string | null;
}

export default function TargetRaceForm({ today, initialValues, serverError }: Props) {
  const { values, errors, pending, setField, handleSubmit } = useTargetRaceForm(today, initialValues);

  return (
    <form method="POST" action="/api/target-race" className="space-y-4" onSubmit={handleSubmit} noValidate>
      <FormField
        id="name"
        label="Nazwa biegu (opcjonalnie)"
        value={values.name}
        onChange={(v) => {
          setField("name", v);
        }}
        placeholder="np. Łemkowyna Ultra Trail"
        error={errors.name}
        icon={<Flag className="size-4" />}
      />

      <FormField
        id="raceDate"
        type="date"
        label="Data biegu"
        value={values.raceDate}
        min={today}
        onChange={(v) => {
          setField("raceDate", v);
        }}
        error={errors.raceDate}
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
        placeholder="np. 100"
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
        placeholder="np. 4000 (0 dla płaskiej trasy)"
        error={errors.elevationGainM}
        icon={<Mountain className="size-4" />}
      />

      <ServerError message={serverError} />

      <SubmitButton pending={pending} pendingText="Zapisywanie..." icon={<Save className="size-4" />}>
        Zapisz bieg docelowy
      </SubmitButton>
    </form>
  );
}
