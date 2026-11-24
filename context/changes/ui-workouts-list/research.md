---
date: 2026-11-24T18:23:04+01:00
researcher: Claude (Opus 5.5) z radoslaw.baszko
git_commit: 7869e5d
branch: main
repository: runlog
topic: "Audyt UI widoku /workouts wg /10x-ui (tokeny, komponenty, stany)"
tags: [research, ui, design-tokens, shadcn, tailwind, workouts, list]
status: complete
last_updated: 2026-11-24
last_updated_by: Claude (Opus 5.5)
last_updated_note: "Po implementacji: status zarzutów pod ## Charges"
---

# Research: Audyt UI widoku /workouts

**Date**: 2026-11-24T18:23:04+01:00
**Researcher**: Claude (Opus 5.5) z radoslaw.baszko
**Git Commit**: 7869e5d
**Branch**: main
**Repository**: runlog

## Research Question

Audyt UI widoku `/workouts` (`src/pages/workouts/index.astro`) zgodnie z `/10x-ui`, w dwóch kierunkach:
(a) od źródła do widoku: które tokeny `.dark` i komponenty z `src/components/ui` pokrywają literały, czego brakuje;
(b) od widoku do źródła: każdy literał i jego zastępstwo.
Stany do sprawdzenia: lista, pusta lista, błąd wczytania, trening nieliczony do oceny, fokus z klawiatury, wejście bez logowania, 375 px. Kontekst: planowana pozycja S-04 (edycja i usuwanie). Wynik: 3–5 zarzutów.

## Summary

- **Widok nie używa design systemu.** W `index.astro` skan (regex z `scripts/check-ui-literals.mjs`) daje 20 dopasowań w 11 liniach, 0 klas ról i 0 importów z `src/components/ui/`. Jedyne elementy na tokenach to `Topbar` i `ServerError`, zaimportowane gotowe (zmiana `ui-workouts-new`).
- **Istniejące tokeny pokrywają 17 z 20 dopasowań.** Wyjątek to 3 dopasowania odznaki „Liczy się do oceny” w `emerald-*` (`index.astro:76`). W `.dark` nie ma roli dla stanu pozytywnego/sukcesu. Grep po `src/**/*.{astro,tsx}`: `emerald` i `green-` występują wyłącznie w tej linii.
- **Komponenty:** `Button` (z `asChild`, `button.tsx:39-43`) i `Card` pokrywają przycisk „Dodaj trening”, karty treningów i stan pusty. Brakuje `Badge` (nie ma go w `ui/`).
- **Stan „nieliczony do oceny”** jest przekazywany wyłącznie przez `opacity-60` na całej pozycji (`index.astro:70`), bez tekstu.
- **S-04** (`roadmap.md`, „Edycja i usuwanie treningów”, status `proposed`) doda akcje na pozycji listy, a pozycja jest dziś inline w stronie (`index.astro:64-96`).

## Charges

| #   | Kategoria                                                    | Dowód (plik:linia)                                                                                                                                                                                                                                                                                                                                                  | Wpływ na użytkownika                                                                                                                                                                                                                                                                                    |
| --- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Brakujące tokeny                                             | `src/pages/workouts/index.astro:38` (gradient `from-blue-200 to-purple-200`), `:43` (`bg-purple-600`, `text-white`, `hover:bg-purple-500`), `:49` (`text-blue-100/60`), `:56` (`border-white/10 bg-white/10 text-white`), `:57` (`text-blue-100/80`), `:58` (`text-purple-300`), `:69` (`border-white/10 bg-white/10 text-white`), `:83,87,91` (`text-blue-100/50`) | Tekst drugorzędny ma trzy różne poziomy przezroczystości (`/50`, `/60`, `/80`) zamiast jednego `text-muted-foreground`, a nagłówek z gradientem wygląda inaczej niż „Dodaj trening” na `/workouts/new`, więc biegacz przechodzący między listą a formularzem widzi dwa różne style tej samej aplikacji. |
| C2  | Brakujące tokeny (brak roli) + brakujący komponent           | `src/pages/workouts/index.astro:76` (`border-emerald-400/40 bg-emerald-500/20 text-emerald-200`); `src/styles/global.css` `.dark` bez roli sukcesu; `src/components/ui/` bez `badge.tsx`                                                                                                                                                                            | Zieleń odznaki istnieje tylko w tym jednym miejscu, poza paletą. Kolejne widoki ze statusem (ocena gotowości, bieg docelowy) wymyślą własne odcienie, a biegacz dostanie różne „zielone” dla tego samego znaczenia „OK”.                                                                                |
| C3  | Brakujący wspólny komponent                                  | `src/pages/workouts/index.astro:41-46` (link stylizowany na przycisk zamiast `Button asChild`), `:56` (stan pusty jako ręczny `div`), `:67-72` (pozycja listy jako ręczny `li` z klasami karty)                                                                                                                                                                     | „Dodaj trening” ma inny hover i fokus niż prawdziwy `Button` (dostaje tylko bazowy obrys linku z `global.css`, bez ringu przycisku), a karty wyglądają podobnie, ale nie identycznie jak `Card` na `/workouts/new`. Każda zmiana wyglądu kart wymaga edycji w dwóch miejscach.                          |
| C4  | Przypadkowa architektura (stan przekazywany tylko wizualnie) | `src/pages/workouts/index.astro:65,70` (`!counted && "opacity-60"`), `:75-79` (odznaka tylko dla liczonych)                                                                                                                                                                                                                                                         | Trening sprzed 84 dni różni się od liczonego tylko przygaszeniem. Czytnik ekranu nie odróżni ich wcale, a na telefonie w słońcu przygaszony tekst (biel 60% na karcie 10% bieli) słabo widać, więc biegacz nie wie, dlaczego część treningów „nie działa”.                                              |
| C5  | Przypadkowa architektura (pozycja inline, S-04)              | `src/pages/workouts/index.astro:64-96` (cały markup pozycji w mapie strony); `context/foundation/roadmap.md` S-04 (akcje edycji i usuwania)                                                                                                                                                                                                                         | Pozycja listy nie jest komponentem. S-04 dopisze do niej przyciski edycji i usuwania wprost w stronie, więc ich fokus i stany powstaną od zera obok reszty literałów, a biegacz dostanie akcje niespójne z resztą UI.                                                                                   |

Sugerowane mapowanie na fazy `/10x-plan` (decyzja należy do planu): C2 → faza tokenów (nowa rola) i biblioteki (`npx shadcn@latest add badge`); C1, C3, C5 → faza „jeden widok” (komponent pozycji listy); C4 → faza stanów. Akcje S-04 nie należą do tej zmiany, tylko miejsce na nie.

### Status zarzutów po implementacji (2026-11-24)

- **C1:** naprawione. `index.astro` bez literałów: nagłówek `text-foreground`, tekst drugorzędny `text-muted-foreground`, link `text-link` (faza 2).
- **C2:** naprawione. Rola `--success`/`--success-foreground` w `:root`, `.dark` i `@theme inline`; `Badge` z wariantem `success` (faza 1). Wartości: `tokens.md` w tym folderze.
- **C3:** naprawione. „Dodaj trening” to `<a class={buttonVariants()}>`; pozycja i stan pusty na `Card` (faza 2).
- **C4:** naprawione. Trening nieliczony ma tekst `sr-only` „Nie liczy się do oceny” (czytnik ekranu podaje status), a wizualnie przygaszone są tylko tło i ramka karty (`border-border/50 bg-card/50`), więc tekst ma pełny kontrast (impl-review F1, `reviews/impl-review.md`). Świadomie bez widocznego tekstowego statusu: odznakę „Poza oknem 84 dni” użytkownik odrzucił po zrzutach (`plan.md`, notatka w Fazie 3). Do ponownej oceny, jeśli użytkownicy będą pytać, dlaczego część treningów wygląda inaczej.
- **C5:** naprawione. Pozycja listy to `WorkoutListItem.astro` z pustym slotem `actions` pod S-04 (faza 2).
- **Deferred poza zarzutami:** paginacja albo limit w `listWorkouts`; akcja „Spróbuj ponownie” przy błędzie wczytania; dopasowanie szarych ról `.dark` (`--secondary`, `--muted`, `--accent`, `--popover`); pomiar kontrastu WCAG tokenów, w tym `--success-foreground` na `--card`.

## Detailed Findings

### (a) Od źródła do widoku

- **Tokeny dostępne w `.dark`** (`src/styles/global.css`, wartości i źródła: `context/archive/2026-11-24-ui-workouts-new/tokens.md`): `--background`, `--background-raised`, `--foreground`, `--card`/`--card-foreground` (biel 10% / biel), `--primary` (purple-600), `--ring` (purple-400), `--link` (purple-300), `--muted-foreground` (blue-100 z 75% krycia), `--border` (biel 10%), `--destructive`.
- **Brak roli dla stanu pozytywnego.** Bloki `:root` i `.dark` w `global.css` nie mają `--success` ani podobnej roli (grep `success|emerald` w `global.css`: 0 trafień). Role `--chart-*` istnieją, ale ich nazwy opisują wykresy, nie status.
- **Komponenty w `src/components/ui/`:** `button.tsx` (warianty `default`, `secondary`, `outline`, `ghost`, `link`, `destructive`; `asChild` przez `@radix-ui/react-slot`, l. 39-43), `card.tsx` (`Card`, `CardHeader`, `CardTitle`, `CardContent`, `CardFooter`, `CardAction`, `CardDescription`), `input.tsx`, `label.tsx`, `LibBadge.astro` (komponent startera, nie odznaka statusu). Brak `badge.tsx`.
- **Użycia w widoku:** 0 klas ról (`bg-primary`, `text-muted-foreground`, `text-link` itd.), 0 importów z `ui/`. Na tokenach są tylko importowane komponenty: `Topbar.astro` (l. 3, 34) i `ServerError.tsx` (l. 4, 54), oba w `GUARDED_FILES`.

### (b) Od widoku do źródła

| Linia      | Literał                                                                                      | Zastępstwo                                                         |
| ---------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 38         | `bg-gradient-to-r from-blue-200 to-purple-200 bg-clip-text text-transparent`                 | `text-foreground` (jak nagłówek `/workouts/new`)                   |
| 43         | `rounded-lg bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-500`      | `Button asChild` (wariant `default`) owijający `<a>`               |
| 49         | `text-blue-100/60`                                                                           | `text-muted-foreground`                                            |
| 56         | `rounded-2xl border border-white/10 bg-white/10 p-6 text-center text-white backdrop-blur-xl` | `Card` + `CardContent` (`backdrop-blur-xl` jak na `/workouts/new`) |
| 57         | `text-blue-100/80`                                                                           | `text-muted-foreground`                                            |
| 58         | `text-purple-300 hover:underline`                                                            | `text-link hover:text-foreground hover:underline`                  |
| 69         | `rounded-xl border border-white/10 bg-white/10 p-4 text-white backdrop-blur-xl`              | `Card` (komponent pozycji listy)                                   |
| 76         | `border-emerald-400/40 bg-emerald-500/20 text-emerald-200 rounded-full px-2 py-0.5 text-xs`  | `Badge` + nowa rola statusu (C2)                                   |
| 83, 87, 91 | `text-blue-100/50`                                                                           | `text-muted-foreground`                                            |

`index.astro` używa już `cn()` w `class:list` (l. 68-71), zgodnie z `CLAUDE.md`.

### Stany (7-stanowa macierz z `/10x-ui`, ocena na stan obecny)

| Stan            | Obecnie                                                                                                                                                      | Dowód                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- |
| default (lista) | literały, bez komponentów                                                                                                                                    | tabela wyżej                                 |
| hover           | tylko „Dodaj trening” (`hover:bg-purple-500`) i link w stanie pustym; pozycje listy nie są interaktywne                                                      | `index.astro:43,58`                          |
| focus-visible   | „Dodaj trening” i link w stanie pustym to `<a>`, więc dostają bazowy obrys 2 px `--ring` z `global.css` (`a:focus-visible`), ale nie ring przycisku `Button` | `global.css` (`@layer base`), `button.tsx:8` |
| disabled        | N/A: widok nie ma kontrolek, które mogą być wyłączone (do S-04)                                                                                              | —                                            |
| error           | `loadError` → `ServerError` (tokeny `destructive`, `role="alert"`), bez akcji ponowienia                                                                     | `index.astro:19-28,53-54`                    |
| empty           | prawdziwy stan pusty z tekstem i linkiem „Dodaj pierwszy trening”                                                                                            | `index.astro:55-61`                          |
| loading         | N/A: lista renderowana po stronie serwera (SSR), brak stanu ładowania po stronie klienta                                                                     | `index.astro:15-29`                          |

Dodatkowy stan domenowy „nieliczony do oceny”: `isCountedTowardScore` (`src/lib/dates.ts:45-47`) zwraca `true` dla `scoringWindowStart(today) ≤ workoutDate ≤ today`, czyli okna 84 dni (`index.astro:50`). Pozycje spoza okna dostają `opacity-60` (l. 70) i nie mają odznaki (l. 75-79). To jedyne rozróżnienie (C4).

### Wejścia do widoku

- **Bez logowania:** `src/middleware.ts:4` (`PROTECTED_ROUTES` zawiera `/workouts`) przekierowuje na `/auth/signin`. Gałąź `!user` w `index.astro:19` jest więc nieosiągalna przez middleware, a pokazanie `loadError` przy `!supabase` dotyczy braku konfiguracji. Surowy JSON się nie pojawia.
- **Pusta lista:** stan pusty z CTA (`index.astro:55-61`), zgodnie z wymaganiem `/10x-ui`.
- **Kolejność i liczba:** `listWorkouts` (`src/lib/services/workouts.ts:31-44`) sortuje malejąco po dacie i `created_at`, bez limitu i paginacji. To nie jest zarzut UI, ale przy długiej historii lista rośnie bez ograniczeń.

### 375 px

Wiersz nagłówka ma `flex-wrap` (l. 37), a metryki to `grid-cols-3` (l. 81) z etykietami `text-xs`. Z kodu wynika, że trzy kolumny po około 100 px mieszczą „Przewyższenie” i „1 877 m D+”, ale **nie zweryfikowano tego wizualnie**: widok wymaga zalogowania, a research nie uruchamiał aplikacji.

## Code References

- `src/pages/workouts/index.astro:12-29` - wczytanie treningów, `loadError`
- `src/pages/workouts/index.astro:37-46` - nagłówek z gradientem i link-przycisk „Dodaj trening”
- `src/pages/workouts/index.astro:49-51` - opis okna 84 dni
- `src/pages/workouts/index.astro:53-61` - błąd i stan pusty
- `src/pages/workouts/index.astro:63-98` - lista i pozycja inline, odznaka, `opacity-60`
- `src/lib/dates.ts:40-47` - `scoringWindowStart`, `isCountedTowardScore`
- `src/lib/format.ts:15-57` - formatery daty, dystansu, przewyższenia, czasu (`—` dla braku)
- `src/lib/services/workouts.ts:31-44` - `listWorkouts`
- `src/components/ui/button.tsx:39-43` - `asChild`
- `src/components/ui/card.tsx` - `Card` i podkomponenty
- `src/styles/global.css` - tokeny `.dark`, brak roli sukcesu
- `context/foundation/roadmap.md` - S-04 `edit-delete-workouts`, status `proposed`

## Architecture Insights

- Wariant kontraktu: **istniejący design system** (tokeny i komponenty z `ui-workouts-new`, reguły w `CLAUDE.md` `## UI`, kontrola `lint:ui`). Zmiana go rozszerza: jedna nowa rola statusu, jeden nowy komponent shadcn (`badge`) i jeden komponent widoku (pozycja listy).
- Nazwa nowej roli to decyzja dla planu. Kandydaci zgodni z konwencją shadcn: `--success`/`--success-foreground` (opisuje rolę, nie kolor), publikowane przez `@theme inline` jak `--link`.
- Komponent pozycji listy może być `.astro` (statyczny), bo pozycja nie ma dziś interakcji. Jeśli S-04 doda akcje po stronie klienta, mogą wymagać wyspy React. To decyzja dla planu S-04, nie tej zmiany.

## Historical Context (from prior changes)

- `context/archive/2026-11-24-ui-workouts-new/research.md`, „Status zarzutów po implementacji”, C1: `workouts/index.astro` jest wymieniony wśród odłożonych plików z literałami. Ta zmiana realizuje tę pozycję dla jednego widoku.
- `context/archive/2026-11-24-ui-workouts-new/plan.md`, „Adaptacje w trakcie implementacji”, p. 1: CLI shadcn generuje import `cn` z paczki `cn` i zbiorczą paczkę `radix-ui`. Przy `npx shadcn@latest add badge` trzeba sprawdzić importy (reguła także w `CLAUDE.md` `## UI`).
- `context/archive/2026-11-24-ui-workouts-new/tokens.md`, „Role jeszcze niedopasowane”: role `--secondary`, `--muted`, `--accent` są w `.dark` szare ze startera. Jeśli `Badge` w wariancie `secondary`/`outline` użyje tych ról, trzeba je dopasować w tej zmianie.

## Related Research

- `context/archive/2026-11-24-ui-workouts-new/research.md` - audyt `/workouts/new` (ten sam kontrakt).

## Open Questions

- **375 px:** układ `grid-cols-3` na telefonie wywnioskowany z kodu, niezweryfikowany wizualnie (wymaga zalogowania). Do sprawdzenia w fazie stanów albo na kitchen sink z danymi przykładowymi. **Rozstrzygnięte:** zrzut `screenshots/dev-ui-mobile.png` (375 px, faza 3) pokazuje trzy kolumny bez nachodzenia, także dla „Przewyższenie” i „1877 m D+”.
- **Nazwa i wartość roli statusu (C2):** decyzja dla planu. Obecny literał to emerald-400/500/200 z przezroczystością. Kontrast na `--card` niezmierzony, tak jak dla pozostałych tokenów. **Rozstrzygnięte częściowo:** rola `--success`/`--success-foreground` z emerald-500/200 w `.dark` (faza 1, `tokens.md`). Pomiar kontrastu pozostaje otwarty.
- **Treść etykiety dla treningu nieliczonego (C4):** decyzja produktowa dla planu, np. odznaka „Poza oknem 84 dni” albo tekst tylko dla czytnika ekranu. **Rozstrzygnięte:** tekst `sr-only` „Nie liczy się do oceny” przy zachowanym `opacity-60`; widoczną odznakę użytkownik odrzucił po zrzutach (faza 3).
