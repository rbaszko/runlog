# Kontrakt design systemu dla listy treningów /workouts: plan implementacji

## Overview

Przepinamy widok `/workouts` (`src/pages/workouts/index.astro`) na istniejący design system: tokeny `.dark`, `Card`, `buttonVariants` i nowy `Badge`. Dochodzi jedna rola statusu `--success`, a pozycja listy i stan pusty stają się komponentami. Trening nieliczony do oceny dostaje tekstowy status zamiast samego przygaszenia. Zmiana realizuje zarzuty C1–C5 z `research.md`.

## Current State Analysis

- `index.astro` ma 20 dopasowań skanu w 11 liniach, 0 klas ról i 0 importów z `src/components/ui/` (research, „Summary”).
- Tokeny `.dark` pokrywają 17 z 20 dopasowań. Odznaka „Liczy się do oceny” (`index.astro:76`) używa `emerald-400/500/200`, a w `.dark` nie ma roli statusu.
- `src/components/ui/` ma `button` (z `buttonVariants`, eksport w `button.tsx:50`), `card`, `input`, `label`. Brak `badge`.
- Trening spoza okna 84 dni (`isCountedTowardScore`, `src/lib/dates.ts:45-47`) dostaje tylko `opacity-60` (`index.astro:70`).
- Pozycja listy jest inline w stronie (`index.astro:64-96`). Roadmapa S-04 (`edit-delete-workouts`, `proposed`) doda na niej akcje edycji i usuwania.
- Kontrola `lint:ui` (`scripts/check-ui-literals.mjs`) pilnuje 9 plików, wśród nich nie ma `index.astro`. Reguły UI są w `CLAUDE.md`, w sekcji `## UI`.

## Desired End State

- `index.astro` oraz nowe `WorkoutListItem.astro` i `WorkoutsEmptyState.astro` mają 0 trafień w `npm run lint:ui` i są na liście `GUARDED_FILES`.
- Nagłówek „Treningi” wygląda jak nagłówek `/workouts/new` (`text-foreground`, bez gradientu). „Dodaj trening” ma wygląd, hover i fokus prawdziwego `Button`.
- Każda pozycja listy ma tekstowy status: „Liczy się do oceny” (`Badge` w wariancie `success`) albo „Poza oknem 84 dni” (`Badge` w wariancie `outline`). Treść karty ma pełny kontrast.
- `WorkoutListItem.astro` ma nazwany slot `actions`, w który S-04 wstawi akcje.
- `/dev/ui` pokazuje sekcję listy (liczony, nieliczony, bez czasu, stan pusty, błąd), a zrzuty desktop i 375 px leżą w folderze zmiany.

### Key Discoveries:

- `Button asChild` nie zadziała w pliku `.astro` z dzieckiem `<a>`: Astro przekazuje dzieci komponentu React jako statyczny HTML (`<astro-slot>`), a `Slot` z Radixa wymaga elementu Reacta. Ten sam mechanizm zepsuł `/dev/ui` w `ui-workouts-new` (`context/archive/2026-11-24-ui-workouts-new/plan.md`, „Adaptacje”, p. 2). Link dostaje więc `class={buttonVariants()}`.
- CLI shadcn generuje import `cn` z paczki `cn` i zbiorczą paczkę `radix-ui` (`CLAUDE.md` `## UI`, archiwum `ui-workouts-new`, „Adaptacje”, p. 1).
- Wartości palety Tailwind 4.3 (`node_modules/tailwindcss/theme.css`): emerald-200 `oklch(90.5% 0.093 164.15)`, emerald-500 `oklch(69.6% 0.17 162.48)`, emerald-600 `oklch(59.6% 0.145 163.225)`, emerald-900 `oklch(37.8% 0.077 168.94)`.

## What We're NOT Doing

- Akcje edycji i usuwania (S-04). Komponent dostaje tylko pusty slot `actions`.
- Paginacja albo limit w `listWorkouts` (research, „Wejścia do widoku”). Poza zakresem UI.
- Pozostałe strony z literałami (`dashboard.astro`, `target-race/*.astro`, `auth/*.astro`, `Welcome.astro`, `Banner.astro`, `SignUpForm.tsx`). **Deferred:** osobne zmiany `/10x-ui`.
- Dopasowanie szarych ról `.dark` (`--secondary`, `--muted`, `--accent`, `--popover`) z notatki F9 w archiwum `tokens.md`. `Badge` używa w tej zmianie tylko wariantów `success` i `outline`, które z tych ról nie korzystają (`outline` używa `--border` i `text-muted-foreground`).
- Akcja „Spróbuj ponownie” w stanie błędu wczytania.
- Pomiar kontrastu WCAG nowych tokenów (punkt otwarty od `ui-workouts-new`).

## Implementation Approach

Kolejność z `/10x-ui`: biblioteka i tokeny → jeden widok → stany → utrwalenie. Po każdej fazie wizualnej ponawiamy skan widoku. Zrzuty robimy z `/dev/ui`, bo `/workouts` wymaga logowania. Rola `--success` zachowuje obecny odcień zieleni, więc wygląd odznaki prawie się nie zmienia, a kolor zyskuje nazwę roli.

## Critical Implementation Details

- **Link wyglądający jak przycisk w `.astro`:** `<a href="/workouts/new" class={buttonVariants()}>`, nie `<Button asChild>` (zob. Key Discoveries). To samo dotyczy linku w stanie pustym, jeśli ma wyglądać jak przycisk.
- **`Badge` w `.astro`:** tekst odznaki jako dziecko komponentu React jest bezpieczny (statyczny HTML w `<span>`), ale bez `asChild`.

## Faza 1: Biblioteka i tokeny

### Overview

Dodajemy `Badge` i rolę `--success`, żeby odznaka statusu miała komponent i token.

### Changes Required:

#### 1. Komponent Badge

**File**: `src/components/ui/badge.tsx` (nowy)

**Intent**: Odznaka statusu z repo zamiast ręcznego `span` (C2).

**Contract**: dodany przez `npx shadcn@latest add badge`. Importy poprawione na `cn` z `@/lib/utils` i pojedynczy `@radix-ui/react-slot` (już w zależnościach). Bez nowej paczki `cn` ani `radix-ui` w `package.json`. Dochodzi wariant `success`: `border-success/40 bg-success/20 text-success-foreground`, bez literałów palety.

#### 2. Rola `--success`

**File**: `src/styles/global.css`

**Intent**: Stan pozytywny ma nazwaną rolę, z której skorzystają kolejne widoki statusu (C2).

**Contract**: `--success` i `--success-foreground` w `:root` (emerald-600 / emerald-900) i w `.dark` (emerald-500 / emerald-200), w `oklch` z palety Tailwind. Publikacja w `@theme inline` jako `--color-success` i `--color-success-foreground` przez `var()`.

#### 3. Zapis wartości

**File**: `context/changes/ui-workouts-list/tokens.md` (nowy)

**Intent**: Surowe wartości i źródło nowej roli zostają w repo, tak jak w `ui-workouts-new`.

**Contract**: tabela token → `oklch` (`:root` i `.dark`) → literał źródłowy (`emerald-*` z `index.astro:76`). Komentarz nad `.dark` w `global.css` wskazuje także ten plik.

### Success Criteria:

#### Automated Verification:

- `badge.tsx` istnieje i importuje `cn` z `@/lib/utils`: `grep -c 'from "@/lib/utils"' src/components/ui/badge.tsx` = 1
- `package.json` nie zawiera zależności `"cn"` ani `"radix-ui"`
- `@theme inline` zawiera obie role: `grep -cE -- '--color-success(-foreground)?:' src/styles/global.css` = 2
- Brak hexów w `global.css`: `grep -cE '#[0-9a-fA-F]{3,8}\b' src/styles/global.css` = 0
- `npm run lint` i `npx astro check` przechodzą

#### Manual Verification:

- `/workouts` po zalogowaniu wygląda jak przed zmianą (faza nie dotyka widoku)

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 2: Jeden widok

### Overview

Przepinamy `index.astro` na tokeny i komponenty, a pozycję listy i stan pusty wydzielamy do komponentów.

### Changes Required:

#### 1. Pozycja listy

**File**: `src/components/workouts/WorkoutListItem.astro` (nowy)

**Intent**: Pozycja listy jako komponent z `Card`, gotowa na akcje S-04 (C3, C5).

**Contract**: props `workout: Workout` i `counted: boolean`. Renderuje `<li>` z `Card` (`backdrop-blur-xl`, odstępy jak dziś). Wiersz nagłówka: data i miejsce na status, plus `<slot name="actions" />`. Metryki w `dl` (`grid-cols-3`) z etykietami `text-muted-foreground`. Odznaka liczonego treningu to `Badge variant="success"`. Przygaszenie `opacity-60` dla nieliczonych zostaje do fazy 3. Formatery z `src/lib/format.ts` bez zmian.

#### 2. Stan pusty

**File**: `src/components/workouts/WorkoutsEmptyState.astro` (nowy)

**Intent**: Stan pusty jako komponent, żeby `/dev/ui` pokazywał ten sam markup co strona (C3).

**Contract**: bez propsów. `Card` z tekstem `text-muted-foreground` i linkiem „Dodaj pierwszy trening” (`text-link hover:text-foreground hover:underline`) do `/workouts/new`.

#### 3. Widok

**File**: `src/pages/workouts/index.astro`

**Intent**: Strona bez literałów, złożona z komponentów (C1, C3).

**Contract**: nagłówek `text-foreground` bez gradientu. „Dodaj trening” to `<a class={buttonVariants()}>`. Opis okna 84 dni `text-muted-foreground`. Lista mapuje treningi na `WorkoutListItem` (z `counted` liczonym w stronie przez `isCountedTowardScore`). Stan pusty to `WorkoutsEmptyState`. Logika wczytania i `loadError` bez zmian.

### Success Criteria:

#### Automated Verification:

- Skan daje 0 trafień: `node scripts/check-ui-literals.mjs` po tymczasowym dopisaniu trzech plików albo bezpośrednio regexem skryptu na `index.astro`, `WorkoutListItem.astro` i `WorkoutsEmptyState.astro`
- `npm run lint` i `npx astro check` przechodzą
- `npm run build` przechodzi

#### Manual Verification:

- `/workouts` po zalogowaniu: nagłówek, przycisk i karty spójne z `/workouts/new`; odznaka zielona jak wcześniej
- Pusta lista (konto bez treningów) pokazuje stan pusty z linkiem
- Tab do „Dodaj trening” pokazuje ring przycisku

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 3: Stany

> **Zmiana decyzji podczas implementacji (2026-11-24, użytkownik):** po obejrzeniu zrzutów widoczna odznaka „Poza oknem 84 dni” odrzucona. Trening nieliczony zostaje przygaszony (`opacity-60`) i dostaje tekst tylko dla czytnika ekranu (`sr-only`) „Nie liczy się do oceny”. Kryterium 3.1 („`opacity-60` nie występuje”) jest przez to nieaktualne; sprawdzamy zamiast niego obecność tekstu `sr-only`. Niski kontrast przygaszonej karty wraca do odłożonych pozycji C4.

### Overview

Tekstowy status dla treningu nieliczonego i sekcja listy na `/dev/ui` jako bramka wizualna.

### Changes Required:

#### 1. Status nieliczonego treningu

**File**: `src/components/workouts/WorkoutListItem.astro`

**Intent**: Każda pozycja ma tekstowy status zamiast samego przygaszenia (C4).

**Contract**: dla `counted === false` renderuje `Badge variant="outline"` z tekstem „Poza oknem 84 dni” i `text-muted-foreground`. `opacity-60` usunięte, treść karty ma pełny kontrast.

#### 2. Sekcja listy w kitchen sink

**File**: `src/pages/dev/ui.astro`

**Intent**: Stany listy widoczne bez logowania, do zrzutów i review.

**Contract**: nowa sekcja „Lista treningów” na tej samej siatce: `ul` z trzema `WorkoutListItem` na przykładowych danych typu `Workout` (liczony z czasem, nieliczony, liczony bez czasu, czyli `durationSeconds: null` → „—”), `WorkoutsEmptyState` i `ServerError` z komunikatem `loadError` ze strony. Stany disabled i loading opisane jako N/A (brak kontrolek do S-04, SSR).

#### 3. Zrzuty

**File**: `context/changes/ui-workouts-list/screenshots/` (nowy katalog)

**Intent**: Dowód wizualny dla review, także dla niezweryfikowanego układu 375 px z researchu.

**Contract**: `dev-ui-desktop.png` (1280 px) i `dev-ui-mobile.png` (375 px) z widoczną sekcją listy oraz `dev-ui-focus-add-button.png` z fokusem na linku w stanie pustym albo na przycisku.

### Success Criteria:

#### Automated Verification:

- `opacity-60` nie występuje w `WorkoutListItem.astro` ani w `index.astro`
- Skan daje 0 trafień w trzech plikach widoku i w `src/pages/dev/ui.astro`
- `npm run lint` i `npx astro check` przechodzą
- `npm run build` przechodzi

#### Manual Verification:

- Zrzuty z `/dev/ui` zapisane i obejrzane: liczony, nieliczony, bez czasu, pusta lista, błąd; 375 px bez nachodzenia tekstu w `grid-cols-3`
- Czytnik ekranu na `/workouts` odczytuje przy każdej pozycji „Liczy się do oceny” albo „Poza oknem 84 dni”

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 4: Utrwalenie

### Overview

Kontrola i reguła obejmują nowe pliki, a odłożone pozycje są opisane.

### Changes Required:

#### 1. Lista pilnowanych plików

**File**: `scripts/check-ui-literals.mjs`

**Intent**: `lint:ui` pilnuje wyczyszczonego widoku.

**Contract**: `GUARDED_FILES` dostaje `src/pages/workouts/index.astro`, `src/components/workouts/WorkoutListItem.astro` i `src/components/workouts/WorkoutsEmptyState.astro`.

#### 2. Reguła UI

**File**: `CLAUDE.md`

**Intent**: Następny agent zna rolę statusu i pułapkę `asChild` w `.astro`.

**Contract**: w istniejącej sekcji `## UI` (przed blokiem 10x-cli): rola `--success` z `Badge variant="success"` dla stanów pozytywnych; link wyglądający jak przycisk w `.astro` to `class={buttonVariants()}`, nie `Button asChild`; komponenty React z propsami JSX (ikony) nie mogą być używane bezpośrednio w `.astro` (stąd `KitchenSink.tsx`).

#### 3. Odłożone pozycje

**File**: `context/changes/ui-workouts-list/research.md`

**Intent**: Charges, których plan nie realizuje, zostają w researchu z uzasadnieniem.

**Contract**: podsekcja „Status zarzutów po implementacji” pod `## Charges`: status C1–C5 i odłożone pozycje (paginacja, akcja ponowienia, szare role, kontrast).

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` kończy się kodem 0 i zgłasza 12 pilnowanych plików
- `npm run build:gated` przechodzi
- `CLAUDE.md` wspomina `--success` i `buttonVariants` w sekcji `## UI` przed znacznikiem `BEGIN @przeprogramowani/10x-cli`

#### Manual Verification:

- Podsekcja statusu zarzutów w `research.md` przejrzana

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- Brak runnera testów w repo. Logika `isCountedTowardScore` się nie zmienia.

### Integration Tests:

- Zmiana nie dotyka API ani auth. Pełny smoke nie jest potrzebny. Po deployu `SMOKE_MODE=readonly` na produkcji (`lessons.md`).

### Manual Testing Steps:

1. `/dev/ui`: sekcja listy na desktopie i 375 px, zrzuty do `screenshots/`.
2. `/workouts` po zalogowaniu: odznaki statusu, spójność z `/workouts/new`, fokus na „Dodaj trening”.
3. Konto bez treningów: stan pusty.
4. Czytnik ekranu: status każdej pozycji.

## Performance Considerations

Brak istotnych. `WorkoutListItem` i `Badge` renderują się statycznie (bez hydratacji), więc lista nie dodaje JS po stronie klienta.

## Migration Notes

Nie dotyczy (brak zmian danych i API).

## References

- Research: `context/changes/ui-workouts-list/research.md` (zarzuty C1–C5)
- Poprzednia zmiana: `context/archive/2026-11-24-ui-workouts-new/` (`plan.md`, „Adaptacje”; `tokens.md`)
- Skill: `.claude/skills/10x-ui/SKILL.md`
- Roadmapa: `context/foundation/roadmap.md` (S-04)

## Adaptacje w trakcie implementacji

1. **Faza 1, badge:** CLI shadcn dodało paczki `cn` i `radix-ui`; odinstalowane, importy na `@/lib/utils` i `@radix-ui/react-slot`.
2. **Faza 3, trening nieliczony:** zamiast odznaki „Poza oknem 84 dni” `opacity-60` + `sr-only` „Nie liczy się do oceny” (decyzja użytkownika po zrzutach, zob. notatka w Fazie 3).
3. **Review (F1):** przygaszenie `opacity-60` na całym `<li>` zastąpione przygaszeniem tła i ramki `Card` (`border-border/50 bg-card/50`), bo obniżało kontrast tekstu poniżej WCAG AA (szacunek recenzenta). Zrzuty podmienione.
4. **Review (F3, F4, F5):** reguła w `CLAUDE.md` mówi `class:list={buttonVariants()}` (ESLint wymusza `class:list`); `/dev/ui` ma jeden `<main>`; `Badge` ma ring fokusu jak `Button`.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Biblioteka i tokeny

#### Automated

- [x] 1.1 `badge.tsx` istnieje i importuje `cn` z `@/lib/utils` — 4fbb277
- [x] 1.2 `package.json` nie zawiera zależności `"cn"` ani `"radix-ui"` — 4fbb277
- [x] 1.3 `@theme inline` zawiera `--color-success` i `--color-success-foreground` — 4fbb277
- [x] 1.4 Brak hexów w `global.css` — 4fbb277
- [x] 1.5 `npm run lint` i `npx astro check` przechodzą — 4fbb277

#### Manual

- [x] 1.6 `/workouts` po zalogowaniu wygląda jak przed zmianą — 4fbb277

### Phase 2: Jeden widok

#### Automated

- [x] 2.1 Skan daje 0 trafień w `index.astro`, `WorkoutListItem.astro` i `WorkoutsEmptyState.astro` — a92daa8
- [x] 2.2 `npm run lint` i `npx astro check` przechodzą — a92daa8
- [x] 2.3 `npm run build` przechodzi — a92daa8

#### Manual

- [x] 2.4 `/workouts`: nagłówek, przycisk i karty spójne z `/workouts/new` — a92daa8
- [x] 2.5 Pusta lista pokazuje stan pusty z linkiem — a92daa8
- [x] 2.6 Tab do „Dodaj trening” pokazuje ring przycisku — a92daa8

### Phase 3: Stany

#### Automated

- [x] 3.1 `opacity-60` nie występuje w `WorkoutListItem.astro` ani w `index.astro` — 99216dc
- [x] 3.2 Skan daje 0 trafień w trzech plikach widoku i w `src/pages/dev/ui.astro` — 99216dc
- [x] 3.3 `npm run lint` i `npx astro check` przechodzą — 99216dc
- [x] 3.4 `npm run build` przechodzi — 99216dc

#### Manual

- [x] 3.5 Zrzuty z `/dev/ui` zapisane i obejrzane, 375 px bez nachodzenia tekstu — 99216dc
- [x] 3.6 Czytnik ekranu odczytuje status każdej pozycji — 99216dc

### Phase 4: Utrwalenie

#### Automated

- [x] 4.1 `npm run lint:ui` kończy się kodem 0 i zgłasza 12 pilnowanych plików — c434f12
- [x] 4.2 `npm run build:gated` przechodzi — c434f12
- [x] 4.3 `CLAUDE.md` wspomina `--success` i `buttonVariants` w sekcji `## UI` — c434f12

#### Manual

- [x] 4.4 Podsekcja statusu zarzutów w `research.md` przejrzana — c434f12
