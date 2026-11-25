// Komunikaty po udanej akcji na treningu (S-04). `?notice=` niesie klucz z białej listy, nigdy tekst —
// tak samo jak `?error=` (`workoutErrorMessage`). Nieznany klucz nie pokazuje niczego.

const WORKOUT_NOTICES = {
  updated: "Trening zapisany.",
  deleted: "Trening usunięty.",
} as const;

export type WorkoutNoticeCode = keyof typeof WORKOUT_NOTICES;

/** Klucz `?notice=` → komunikat; brak, pusty albo nieznany klucz → `null`. */
export function workoutNoticeMessage(code: string | null): string | null {
  if (code === null || !Object.hasOwn(WORKOUT_NOTICES, code)) return null;
  return WORKOUT_NOTICES[code as WorkoutNoticeCode];
}
