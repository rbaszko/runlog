# Follow-ups z impl-review readiness-score

## F8 — `/target-race` pobiera całą historię treningów

- **Gdzie**: `src/pages/target-race/index.astro` (`listWorkouts`), `src/lib/services/workouts.ts:31-44`.
- **Problem**: ocena używa tylko 84 dni, a strona pobiera wszystkie treningi biegacza. Przy skali `small` (PRD) bez znaczenia; izolacja poprawna (`user_id` + RLS).
- **Plan naprawy**: gdy wzrośnie liczba treningów lub czas odpowiedzi zbliży się do 1 s — funkcja serwisu z `.gte("workout_date", scoringWindowStart(today))` używana przez `/target-race`.
- **Decyzja**: odłożone, triaż 2026-11-25.
