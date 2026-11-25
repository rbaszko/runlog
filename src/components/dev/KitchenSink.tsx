import type { ReactNode } from "react";
import { Plus, Route, Trash2 } from "lucide-react";
import DeleteAccountForm from "@/components/account/DeleteAccountForm";
import { ACCOUNT_ERRORS } from "@/lib/validation/account";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { Card, CardContent } from "@/components/ui/card";

/** Statyczne stany formularza treningu dla `/dev/ui` (kitchen sink, tylko w trybie dev). */

function noop() {
  return undefined;
}

function StateCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="gap-3 backdrop-blur-xl">
      <CardContent className="space-y-3">
        <h2 className="text-foreground text-sm font-semibold">{title}</h2>
        {children}
      </CardContent>
    </Card>
  );
}

export function KitchenSink() {
  return (
    <>
      <StateCard title="2–3. hover i focus-visible">
        <p className="text-muted-foreground text-xs">
          Najedź kursorem na przycisk i link, potem przejdź klawiszem Tab przez pole, przycisk i link.
        </p>
        <FormField
          id="ks-focus"
          label="Dystans (km)"
          value=""
          onChange={noop}
          placeholder="np. 12,5"
          icon={<Route className="size-4" />}
        />
        <SubmitButton pending={false} pendingText="Zapisywanie..." icon={<Plus className="size-4" />}>
          Zapisz trening
        </SubmitButton>
        <p className="text-center text-sm">
          <a href="/dev/ui" className="text-link hover:text-foreground hover:underline">
            Anuluj
          </a>
        </p>
      </StateCard>

      <StateCard title="4. disabled / 7. loading">
        <p className="text-muted-foreground text-xs">
          Po poprawnym wysłaniu przycisk jest zablokowany i pokazuje spinner, dopóki serwer nie odpowie.
        </p>
        <SubmitButton pending pendingText="Zapisywanie..." icon={<Plus className="size-4" />}>
          Zapisz trening
        </SubmitButton>
      </StateCard>

      <StateCard title="5a. error pola">
        <FormField
          id="ks-error"
          label="Dystans (km)"
          value="-3"
          onChange={noop}
          error="Dystans musi być większy od 0."
          icon={<Route className="size-4" />}
        />
      </StateCard>

      <StateCard title="5b. error serwera">
        <ServerError message="Nie udało się zapisać treningu. Spróbuj ponownie." />
      </StateCard>

      <StateCard title="6. empty">
        <p className="text-muted-foreground text-sm">
          N/A: formularz nie ma stanu „brak danych”. Pola mają placeholdery, a data domyślnie ustawia się na dziś.
        </p>
      </StateCard>
    </>
  );
}

const SAMPLE_ACCOUNT_EMAIL = "biegacz@example.com";

/** Stany formularza usunięcia konta (S-06) dla `/dev/ui`. Nie wysyłaj — konto przykładowe. */
export function AccountKitchenSink() {
  return (
    <>
      <StateCard title="default / empty: przycisk zablokowany">
        <DeleteAccountForm accountEmail={SAMPLE_ACCOUNT_EMAIL} />
      </StateCard>

      <StateCard title="zgodny e-mail: przycisk aktywny (hover, focus-visible)">
        <DeleteAccountForm accountEmail={SAMPLE_ACCOUNT_EMAIL} initialValue={SAMPLE_ACCOUNT_EMAIL} />
      </StateCard>

      <StateCard title="error: ?error=emailMismatch">
        <DeleteAccountForm accountEmail={SAMPLE_ACCOUNT_EMAIL} serverError={ACCOUNT_ERRORS.emailMismatch} />
      </StateCard>

      <StateCard title="loading: po wysłaniu">
        <SubmitButton
          variant="destructive"
          pending
          pendingText="Usuwanie konta..."
          icon={<Trash2 className="size-4" />}
        >
          Usuń konto na zawsze
        </SubmitButton>
      </StateCard>
    </>
  );
}
