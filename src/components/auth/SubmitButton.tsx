import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

interface SubmitButtonProps {
  /** Formularz w trakcie wysyłania (z `useSubmitPending`): przycisk zablokowany, spinner. */
  pending: boolean;
  pendingText: string;
  icon: ReactNode;
  children: ReactNode;
  /** `destructive` dla akcji nieodwracalnych (usunięcie konta, S-06). */
  variant?: "default" | "destructive";
  /** Zablokowany niezależnie od wysyłania, np. dopóki potwierdzenie nie jest poprawne. */
  disabled?: boolean;
}

export function SubmitButton({
  pending,
  pendingText,
  icon,
  children,
  variant = "default",
  disabled = false,
}: SubmitButtonProps) {
  return (
    <Button type="submit" variant={variant} disabled={pending || disabled} className="w-full">
      {pending ? (
        <span className="flex items-center gap-2">
          {/* Spinner w kolorze tekstu przycisku — pasuje do każdego wariantu. */}
          <span className="size-4 animate-spin rounded-full border-2 border-current/30 border-t-current" />
          {pendingText}
        </span>
      ) : (
        <span className="flex items-center gap-2">
          {icon}
          {children}
        </span>
      )}
    </Button>
  );
}
