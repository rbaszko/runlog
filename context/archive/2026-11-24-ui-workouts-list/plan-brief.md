# Kontrakt design systemu dla listy treningów /workouts: plan brief

> Full plan: `context/changes/ui-workouts-list/plan.md`
> Research: `context/changes/ui-workouts-list/research.md`

## What & Why

Lista treningów `/workouts` nadal ma kolory wpisane na sztywno: 20 dopasowań, 0 tokenów, 0 komponentów z `ui/`. Przez to wygląda inaczej niż przepięty już formularz `/workouts/new`. Zielona odznaka „Liczy się do oceny” nie ma roli w palecie, a trening spoza okna 84 dni różni się tylko przygaszeniem, którego czytnik ekranu nie odczyta.

## Starting Point

Design system z `ui-workouts-new` działa: tokeny `.dark`, `Button`/`Card`, `lint:ui` i sekcja `## UI` w `CLAUDE.md`. Brakuje roli statusu, komponentu `Badge` i komponentu pozycji listy, a pozycja jest wpisana w stronę. S-04 doda na niej akcje edycji i usuwania.

## Desired End State

`/workouts` składa się z tokenów i komponentów repo, a nagłówek i przycisk są spójne z formularzem. Każdy trening ma tekstowy status: zielona odznaka „Liczy się do oceny” albo przygaszenie z tekstem dla czytnika „Nie liczy się do oceny”. Pozycja listy to komponent ze slotem na akcje S-04. Stany listy da się obejrzeć na `/dev/ui` bez logowania, a `lint:ui` pilnuje trzech nowych plików.

## Key Decisions Made

| Decision           | Choice                                                                                                                  | Why (1 sentence)                                                   | Source        |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ------------- |
| Wariant kontraktu  | Istniejący design system, rozszerzamy                                                                                   | Tokeny, komponenty i kontrola już działają                         | Research      |
| Rola statusu       | `--success` / `--success-foreground` z obecnych emerald, wariant `success` w `Badge`                                    | Zachowuje wygląd, a kolejne widoki statusu użyją tej samej zieleni | Plan          |
| Trening nieliczony | `opacity-60` + tekst `sr-only` „Nie liczy się do oceny” (zmienione po zrzutach; pierwotnie odznaka „Poza oknem 84 dni”) | Wygląd jak wcześniej, a czytnik ekranu nadal podaje status         | Implementacja |
| Komponent pozycji  | `WorkoutListItem.astro` ze slotem `actions`                                                                             | Zero JS po stronie klienta; S-04 wstawi akcje w slot               | Plan          |
| Link-przycisk      | `class={buttonVariants()}` zamiast `Button asChild`                                                                     | `asChild` nie działa z dziećmi z `.astro`                          | Plan          |
| Weryfikacja        | Sekcja listy na `/dev/ui` + zrzuty desktop i 375 px                                                                     | Zrzuty bez logowania, powtarzalne                                  | Plan          |

## Scope

**In scope:**

- `badge.tsx` (shadcn) z wariantem `success`, rola `--success` w `global.css`, `tokens.md`
- `WorkoutListItem.astro`, `WorkoutsEmptyState.astro`, `index.astro` na tokenach
- Tekst `sr-only` dla treningu nieliczonego, sekcja listy na `/dev/ui`, zrzuty
- `GUARDED_FILES` +3, sekcja `## UI` w `CLAUDE.md`, status zarzutów w `research.md`

**Out of scope:**

- Akcje edycji i usuwania (S-04), paginacja, akcja ponowienia przy błędzie
- Pozostałe strony z literałami, szare role `.dark`, pomiar kontrastu WCAG

## Architecture / Approach

Wartości `--success` są w `:root`/`.dark` i publikowane przez `@theme inline`, a `Badge` używa ich przez `bg-success/20` i `text-success-foreground`. Strona `index.astro` liczy `counted` i mapuje treningi na statyczny `WorkoutListItem.astro` (Card, Badge bez hydratacji). `/dev/ui` używa tych samych komponentów z przykładowymi danymi.

## Phases at a Glance

| Phase                  | What it delivers                                                     | Key risk                                                                |
| ---------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| 1. Biblioteka i tokeny | `Badge` z wariantem `success`, rola `--success`                      | CLI shadcn znowu doda paczki `cn`/`radix-ui`                            |
| 2. Jeden widok         | `index.astro` + 2 komponenty, 0 literałów                            | Link-przycisk z `asChild` w `.astro` (uniknięte przez `buttonVariants`) |
| 3. Stany               | Status `sr-only` dla nieliczonych, sekcja listy na `/dev/ui`, zrzuty | Układ `grid-cols-3` przy 375 px                                         |
| 4. Utrwalenie          | `lint:ui` na 12 plikach, reguły w `CLAUDE.md`                        | Brak                                                                    |

**Prerequisites:** `npm run dev` do zrzutów; konto z treningami i bez nich do ręcznych sprawdzeń.
**Estimated effort:** ok. 1–2 sesje, 4 małe fazy.

## Open Risks & Assumptions

- Odcień ramki odznaki zmienia się z emerald-400/40 na `success` (emerald-500)/40. Różnica niewielka, sprawdzana ręcznie w fazie 2.
- Kontrast `--success-foreground` na `--card` niezmierzony, jak pozostałe tokeny.

## Success Criteria (Summary)

- Biegacz widzi listę spójną z formularzem i przy każdym treningu wie, czy liczy się on do oceny.
- Czytnik ekranu podaje status każdej pozycji.
- S-04 dodaje akcje do gotowego komponentu, a `lint:ui` nie przepuści nowych literałów w liście.
