---
change_id: ui-workouts-new
title: Audyt UI i kontrakt design systemu dla widoku /workouts/new
status: archived
created: 2026-11-24
updated: 2026-11-24
archived_at: 2026-11-24T17:08:09Z
---

## Notes

Zmiana prowadzona przez `/10x-ui`.

- **Widok (jeden):** `/workouts/new`, czyli `src/pages/workouts/new.astro` oraz `src/components/workouts/WorkoutForm.tsx`. Widok korzysta z `src/components/auth/{FormField,SubmitButton,ServerError}.tsx` i `src/components/Topbar.astro`.
- **Źródło tokenów:** `src/styles/global.css` (`:root`, `.dark`, `@theme inline`); komponenty w `src/components/ui/` (shadcn, styl new-york).
- **Wariant kontraktu:** świeży starter z martwym plikiem tokenów. Tokeny shadcn `neutral` istnieją, ale żaden plik widoku ich nie czyta. `.dark` nigdy nie jest włączane. `bg-cosmic` ma kolory hex wpisane na sztywno poza tokenami. Faza 1: przenieść obecny ciemny i fioletowy wygląd do tokenów i przepiąć widok na klasy ról (`bg-primary`, `text-muted-foreground`, `border-input`...). Nowe wartości wybieramy dopiero po tym kroku.
- **Wstępny audyt (2026-11-24), linie z literałami / użycia tokenów:** new.astro 3/0, FormField 5/0, SubmitButton 2/0, ServerError 1/0, Topbar 9/0, WorkoutForm 0/0. Jedyny import z `ui/` (`Button` w SubmitButton) ma nadpisane kolory przez `bg-purple-600`.
- **Ryzyko zakresu:** `FormField`, `SubmitButton` i `ServerError` są współdzielone z formularzami auth i target-race. Zmiana tokenów i tych komponentów wpłynie też na tamte widoki. Research ma to policzyć, a plan zdecydować.
- **Reguły dla agenta:** `CLAUDE.md` i `AGENTS.md` nie mają sekcji o UI. Blok UI dopisujemy w kroku „Make it stick”, poza blokiem `@przeprogramowani/10x-cli`.
