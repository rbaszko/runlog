import { useId } from "react";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirmStep } from "@/components/hooks/useConfirmStep";
import { useSubmitPending } from "@/components/hooks/useSubmitPending";
import { withPage } from "@/lib/pagination";

interface Props {
  workoutId: string;
  /** Data treningu do wyświetlenia (np. „23 lis 2026”) — rozróżnia przyciski dla czytników ekranu. */
  dateLabel: string;
  /** Strona listy, na którą trasa wraca po usunięciu (domyślnie 1). */
  page?: number;
  /** Tylko `/dev/ui`: start od kroku potwierdzenia (statyczny stan do zrzutów). */
  initialConfirming?: boolean;
}

/**
 * Usuwanie treningu w dwóch krokach w miejscu (S-04): „Usuń” → „Usunąć ten trening?” z potwierdzeniem i „Anuluj”.
 * Bez JS przycisk „Usuń” nic nie robi — nie da się usunąć treningu przypadkiem.
 */
export default function DeleteWorkoutButton({ workoutId, dateLabel, page = 1, initialConfirming = false }: Props) {
  const { confirming, start, cancel, triggerRef, confirmRef } = useConfirmStep(initialConfirming);
  const { pending, markPending } = useSubmitPending();
  // Pytanie opisuje przycisk potwierdzenia, więc czytnik ekranu przeczyta je po przeniesieniu fokusu.
  const questionId = useId();

  if (!confirming) {
    return (
      <Button
        ref={triggerRef}
        type="button"
        variant="ghost"
        size="sm"
        onClick={start}
        aria-label={`Usuń trening z ${dateLabel}`}
      >
        Usuń
      </Button>
    );
  }

  return (
    <form
      method="POST"
      action={withPage(`/api/workouts/${workoutId}/delete`, page)}
      className="flex flex-wrap items-center gap-2"
      onSubmit={(e) => {
        if (pending) {
          e.preventDefault();
          return;
        }
        markPending();
      }}
      // Escape działa jak „Anuluj” (fokus wraca na „Usuń”), dopóki formularz nie został wysłany.
      onKeyDown={(e) => {
        if (e.key === "Escape" && !pending) cancel();
      }}
    >
      <span id={questionId} className="text-foreground text-sm">
        Usunąć ten trening?
      </span>
      <Button
        ref={confirmRef}
        type="submit"
        variant="destructive"
        size="sm"
        disabled={pending}
        aria-label={`Usuń trening z ${dateLabel} na stałe`}
        aria-describedby={questionId}
      >
        <Trash2 className="size-4" />
        {pending ? "Usuwanie..." : "Usuń"}
      </Button>
      <Button type="button" variant="ghost" size="sm" onClick={cancel} disabled={pending}>
        Anuluj
      </Button>
    </form>
  );
}
