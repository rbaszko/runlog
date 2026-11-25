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

// Komunikat po usunięciu konta (S-06), pokazywany na stronie głównej. Osobna mapa: `/` nie zna kluczy treningów.
const ACCOUNT_NOTICES = {
  accountDeleted: "Konto i wszystkie dane zostały usunięte.",
} as const;

export type AccountNoticeCode = keyof typeof ACCOUNT_NOTICES;

/** Klucz `?notice=` na `/` → komunikat; brak, pusty albo nieznany klucz → `null`. */
export function accountNoticeMessage(code: string | null): string | null {
  if (code === null || !Object.hasOwn(ACCOUNT_NOTICES, code)) return null;
  return ACCOUNT_NOTICES[code as AccountNoticeCode];
}
