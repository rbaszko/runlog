import { Mail, Trash2 } from "lucide-react";
import { FormField } from "@/components/auth/FormField";
import { SubmitButton } from "@/components/auth/SubmitButton";
import { ServerError } from "@/components/auth/ServerError";
import { useDeleteAccountForm } from "@/components/hooks/useDeleteAccountForm";

interface Props {
  /** Adres e-mail zalogowanego biegacza — jedyna wartość, która odblokowuje usunięcie. */
  accountEmail: string;
  /** Błąd dotyczący wpisanego adresu (`emailMismatch`) — pokazany przy polu, z `aria-invalid`. */
  fieldError?: string | null;
  /** Pozostałe błędy serwera (`deleteFailed`) — pokazane pod polem. */
  serverError?: string | null;
  /** Tylko `/dev/ui`: wpisana wartość na start (statyczne stany do zrzutów). */
  initialValue?: string;
}

/**
 * Usunięcie konta (S-06): przycisk jest aktywny dopiero po wpisaniu adresu e-mail konta.
 * Wymaga JS (jak `DeleteWorkoutButton`): HTML z serwera ma zablokowany przycisk, więc bez JS konta nie da się
 * usunąć przypadkiem. Serwer i tak sprawdza adres ponownie (`?error=emailMismatch`).
 */
export default function DeleteAccountForm({
  accountEmail,
  fieldError: initialFieldError,
  serverError,
  initialValue,
}: Props) {
  const { confirmEmail, setConfirmEmail, fieldError, matches, pending, handleSubmit } = useDeleteAccountForm(
    accountEmail,
    initialValue,
    initialFieldError,
  );

  return (
    <form method="POST" action="/api/account/delete" className="space-y-4" onSubmit={handleSubmit} noValidate>
      <FormField
        id="confirmEmail"
        type="email"
        label="Wpisz swój e-mail, aby potwierdzić"
        value={confirmEmail}
        onChange={setConfirmEmail}
        autoComplete="off"
        error={fieldError}
        hint={
          <p className="text-muted-foreground mt-1 text-xs">
            Przycisk usunięcia odblokuje się po wpisaniu adresu Twojego konta.
          </p>
        }
        icon={<Mail className="size-4" />}
      />

      <ServerError message={serverError} />

      <SubmitButton
        variant="destructive"
        pending={pending}
        disabled={!matches}
        pendingText="Usuwanie konta..."
        icon={<Trash2 className="size-4" />}
      >
        Usuń konto na zawsze
      </SubmitButton>
    </form>
  );
}
