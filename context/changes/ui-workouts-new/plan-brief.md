# Kontrakt design systemu dla /workouts/new: plan brief

> Full plan: `context/changes/ui-workouts-new/plan.md`
> Research: `context/changes/ui-workouts-new/research.md`

## What & Why

Widok dodawania treningu wygląda poprawnie, ale jest sklejony z kolorów wpisanych na sztywno: 40 dopasowań na tej ścieżce, a tokenów nie czyta żaden z 20 plików widoków. Każdy nowy element trzeba więc dobierać ręcznie. Do tego stan ładowania prawdopodobnie nigdy się nie pokazuje (podwójne kliknięcie może zapisać trening dwa razy), błędy nie są dostępne dla czytników ekranu, a fokus na linkach jest ledwo widoczny.

## Starting Point

Repo ma poprawnie zbudowane tokeny shadcn (`global.css`), ale aktywny jest jasny, szary `:root`, a `.dark` nigdy nie jest włączane. W `ui/` jest tylko `button.tsx`. Wspólne `FormField`/`SubmitButton`/`ServerError` w `auth/` używane są przez 4 formularze, wszystkie z natywnym POST, przy którym `useFormStatus` nie działa.

## Desired End State

`/workouts/new` wygląda jak dziś, ale wszystkie kolory biorą się z `.dark`, a pola, karta i przycisk to komponenty shadcn. Przycisk blokuje się przy wysyłce we wszystkich 4 formularzach. Błędy są ogłaszane przez czytnik ekranu, a fokus jest widoczny. Strona `/dev/ui` pokazuje 7 stanów, a `build:gated` przerywa build, gdy ktoś wpisze kolor na sztywno w pilnowanym pliku.

## Key Decisions Made

| Decision          | Choice                                                                                | Why (1 sentence)                                                                 | Source   |
| ----------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | -------- |
| Wariant kontraktu | Martwy plik tokenów: najpierw obecny wygląd do tokenów                                | Tokeny i `@theme inline` są poprawne, tylko nieużywane                           | Research |
| Ciemny motyw      | `class="dark"` na `<html>`, wartości w `.dark`                                        | Konwencja shadcn, warianty `dark:` działają, jasny `:root` zostaje na przyszłość | Plan     |
| Zakres            | Wspólne komponenty i tokeny zmieniają się wszędzie, inne strony nie                   | Jedno źródło prawdy bez kopii komponentów, zasada „jeden widok na zmianę”        | Plan     |
| Stan ładowania    | Hook `useSubmitPending` + prop `pending` w `SubmitButton`                             | Naprawia 4 formularze bez zmiany kontraktu API                                   | Plan     |
| C5                | Teraz `lang="pl"` i polski Topbar, `?error=` i powrót po logowaniu odłożone           | Pozostałe pozycje dotykają API i auth, nie UI                                    | Plan     |
| Wygląd            | `bg-cosmic` przez tokeny, nagłówek bez gradientu                                      | Znajomy wygląd, jedno źródło kolorów, lepszy kontrast                            | Plan     |
| Kitchen sink      | `/dev/ui`, 404 poza trybem dev                                                        | Stałe miejsce na zrzuty kolejnych zmian UI                                       | Plan     |
| Kontrola          | `scripts/check-ui-literals.mjs` w `build:gated` i lint-staged + `## UI` w `CLAUDE.md` | Bez nowych zależności, blokuje deploy (`lessons.md`)                             | Plan     |

## Scope

**In scope:**

- `Layout.astro` (`lang`, `class`), tokeny `.dark` plus dwa nowe (`--background-raised`, `--link`), `bg-cosmic`, fokus bazowy
- shadcn `input`, `label`, `card`
- `FormField`, `PasswordToggle`, `SubmitButton`, `ServerError`, `Topbar`, `workouts/new.astro`
- `useSubmitPending` w 4 formularzach, ARIA błędów
- `/dev/ui`, zrzuty, skrypt kontroli, sekcja UI w `CLAUDE.md`

**Out of scope:**

- Kolory wpisane na sztywno w pozostałych stronach (ok. 140 trafień, deferred)
- `?error=` (whitelista albo kody błędów) i powrót po logowaniu (deferred)
- Przełącznik motywu, przenosiny komponentów z `auth/`, zmiana POST na fetch, Playwright, tłumaczenie treści formularzy auth

## Architecture / Approach

Wartości w `:root` i `.dark` są publikowane przez `@theme inline` jako `--color-*`, a widoki używają klas ról (`bg-primary`, `text-muted-foreground`, `text-link`). Komponenty pochodzą z `src/components/ui/` (shadcn), a wspólne komponenty formularzy w `auth/` składają się z nich. Stan wysyłki to lokalna flaga React ustawiana w `onSubmit` po walidacji, resetowana przy powrocie z bfcache.

## Phases at a Glance

| Phase                      | What it delivers                                                          | Key risk                                                 |
| -------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1. Środowisko i biblioteka | `input`/`label`/`card`, `<html lang="pl" class="dark">`                   | CLI shadcn chce nadpisać `button.tsx` lub `global.css`   |
| 2. Wartości tokenów        | Ciemny i fioletowy motyw w `.dark`, `bg-cosmic` z tokenów, widoczny fokus | Konwersja hex → oklch zmienia odcień gradientu           |
| 3. Jeden widok             | Ścieżka `/workouts/new` z 0 trafieniami w skanie                          | Regresje wizualne w formularzach auth i biegu docelowego |
| 4. Stany                   | Działający pending, ARIA, `/dev/ui` + zrzuty                              | Flaga zostaje `true` po powrocie Wstecz                  |
| 5. Utrwalenie              | `lint:ui` w `build:gated` i lint-staged, `## UI` w `CLAUDE.md`            | Fałszywe trafienia regexu                                |

**Prerequisites:** lokalny Supabase do `npm run smoke`, `npm run dev` do zrzutów.
**Estimated effort:** ok. 2–3 sesje, 5 faz, każda z ręcznym potwierdzeniem.

## Open Risks & Assumptions

- C3 to wniosek z semantyki React 19, niepotwierdzony w przeglądarce. Kryterium 4.6 go weryfikuje. Nawet jeśli `useFormStatus` jednak działa, prop `pending` jest prostszy i testowalny w kitchen sink.
- Strony spoza zakresu będą przejściowo mieszane: karty na kolorach wpisanych na sztywno, pola na tokenach.
- Kontrast `--link` (purple-300) i `--muted-foreground` na ciemnym tle przyjęty z obecnego wyglądu, bez formalnego pomiaru WCAG.

## Success Criteria (Summary)

- Biegacz widzi ten sam ciemny i fioletowy formularz, a przycisk przy zapisie się blokuje i nie da się zapisać treningu dwa razy.
- Użytkownik klawiatury i czytnika ekranu wie, gdzie jest fokus i które pole jest błędne.
- Następny agent dodający widok znajduje tokeny i komponenty w repo, a `build:gated` nie przepuści koloru wpisanego na sztywno w pilnowanych plikach.
