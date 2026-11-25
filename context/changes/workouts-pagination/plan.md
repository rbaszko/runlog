# Paginacja listy treningów: plan implementacji

## Overview

Lista `/workouts` pokazuje treningi po 4 na stronę, z linkami „Nowsze” / „Starsze” i licznikiem „Strona X z Y”. Edycja i usunięcie treningu wracają na stronę, z której biegacz przyszedł. Ocena gotowości i oznaczenie „Liczy się do oceny” nie zależą od strony. Zmiana spoza roadmapy (M-1 zamknięty, paginacji nie ma w PRD).

## Current State Analysis

- `/workouts` (`src/pages/workouts/index.astro:31`) pobiera wszystkie treningi przez `listWorkouts` (`src/lib/services/workouts.ts:33`), od najnowszych (`workout_date` malejąco, potem `created_at` malejąco), i renderuje je w `<ul>` przez `WorkoutListItem` + `WorkoutActions`.
- `listWorkouts` wywołuje też `/target-race` (`src/pages/target-race/index.astro:32`) do `computeReadiness` — ta funkcja musi dalej zwracać pełną listę.
- Oznaczenie „Liczy się do oceny” liczy się dla każdego wiersza osobno (`isCountedTowardScore(workout.workoutDate, today)`), więc nie zależy od strony.
- Trasy akcji przekierowują na stały adres: edycja `/workouts?notice=updated` (`src/pages/api/workouts/[id].ts:61`), usunięcie `/workouts?notice=deleted` (`src/pages/api/workouts/[id]/delete.ts:41`), błędy listy `/workouts?error=<kod>`, błędy formularza `/workouts/<id>/edit?error=<kod>` (`[id].ts:18`). Dodanie: `/workouts` (`src/pages/api/workouts.ts:44`).
- Link „Edytuj” (`src/components/workouts/WorkoutActions.astro:19`) i formularz usunięcia (`src/components/workouts/DeleteWorkoutButton.tsx:43`) nie niosą żadnego kontekstu strony. Strona edycji ma linki „Anuluj” / „Wróć” na sztywno do `/workouts` (`src/pages/workouts/[id]/edit.astro`).
- Smoke (`scripts/smoke.mjs`) ma jeden trening i sprawdza dokładne adresy `/workouts?notice=updated`, `/workouts?error=notFound`, `/workouts/<id>/edit?error=dateInFuture`.
- `/dev/ui` (`src/pages/dev/ui.astro:128-168`) pokazuje stany listy; CLAUDE.md wymaga utrzymania kitchen sink i zrzutów po zmianach wizualnych.

## Desired End State

- `/workouts` pokazuje maks. 4 treningi; przy więcej niż 4 pod listą jest nawigacja „Stronicowanie treningów” z „Nowsze” (strona − 1), „Strona X z Y”, „Starsze” (strona + 1). Na pierwszej stronie „Nowsze”, na ostatniej „Starsze” są nieaktywne. Przy ≤ 4 treningach nawigacji nie ma.
- `?page=` niebędące dodatnią liczbą całkowitą → strona 1; numer ponad zakres → ostatnia strona (adres się nie zmienia).
- Edycja i usunięcie ze strony N wracają na `/workouts?page=N&notice=…` (dla N = 1 bez parametru `page`, czyli adresy jak dziś). „Anuluj”, „Wróć” i błędy formularza edycji zachowują stronę. Dodanie treningu zawsze wraca na stronę 1.
- Ocena gotowości na `/target-race` bez zmian.

### Key Discoveries:

- `listWorkouts` współdzielona z oceną gotowości — paginacja dostaje osobną funkcję serwisu (`src/lib/services/workouts.ts:33`, `src/pages/target-race/index.astro:32`).
- Numer strony najprościej przenieść w adresie akcji (`/api/workouts/<id>?page=N`) — `WorkoutForm` już przyjmuje `action` (`src/components/workouts/WorkoutForm.tsx:18`), więc nie trzeba ukrytego pola.
- Strona 1 bez parametru `page` zachowuje dzisiejsze adresy, więc istniejące sprawdzenia smoke z `exactLocation` przechodzą bez zmian.
- Czyste moduły w `src/lib/` mają testy vitest (`src/lib/*.test.ts`), np. `notices.test.ts`, `routes.test.ts`.

### Decyzje (ustalone w planowaniu)

- **Rozmiar strony:** 4 treningi.
- **Kontrolki:** „Nowsze” / „Starsze” + „Strona X z Y” (linki `?page=N`, bez JS).
- **Powrót:** edycja i usunięcie wracają na tę samą stronę; dodanie na stronę 1.
- **Zły `?page=`:** nieliczba lub < 1 → 1; ponad zakres → ostatnia strona, bez przekierowania.

## What We're NOT Doing

- Sortowania treningów (FR-005) ani wyboru rozmiaru strony przez biegacza.
- Numerów stron (1 2 3 …), „Pokaż więcej” ani nieskończonego przewijania.
- Zmian w `listWorkouts`, ocenie gotowości (`src/lib/readiness.ts`) ani `/target-race`.
- Przekierowań poprawiających `?page=` w pasku adresu.
- Migracji bazy ani indeksów.
- Powrotu na stronę „z nowym treningiem” po dodaniu — dodanie zawsze wraca na stronę 1.

## Implementation Approach

Cała logika numerów stron w czystym module `src/lib/pagination.ts` (testy vitest). Serwis dostaje `listWorkoutsPage`, która liczy treningi, przycina stronę do zakresu i pobiera jeden wycinek. Strona listy renderuje nowy komponent `WorkoutsPagination.astro`. W fazie 2 numer strony płynie: lista → „Edytuj” / formularz usunięcia (adres akcji) → trasa → przekierowanie zbudowane tym samym helperem.

## Critical Implementation Details

- **Kolejność zapytań w `listWorkoutsPage`:** PostgREST z `count: "exact"` i `range` poza liczbą wierszy zwraca błąd 416 (`PGRST103`) zamiast pustej listy. Dlatego najpierw licznik (`select("id", { count: "exact", head: true })`), potem przycięcie strony, potem `range` na poprawnej stronie. Przy 0 treningów drugie zapytanie można pominąć.
- **Stabilna kolejność:** `range` musi używać tej samej kolejności co `listWorkouts` (`workout_date` desc, `created_at` desc). Dla pełnej stabilności między stronami dołóż `id` jako trzeci klucz sortowania.

## Phase 1: Stronicowana lista

### Overview

`/workouts` pokazuje 4 treningi na stronę z nawigacją; zły lub za duży `?page=` jest obsłużony. Akcje jeszcze wracają na stronę 1.

### Changes Required:

#### 1. Logika paginacji

**File**: `src/lib/pagination.ts` (nowy), `src/lib/pagination.test.ts` (nowy)

**Intent**: Jedno miejsce na reguły numerów stron i adres powrotu — używane przez stronę listy, komponent nawigacji, stronę edycji i trasy.

**Contract**:

- `WORKOUTS_PAGE_SIZE = 4`.
- `parsePageParam(raw: string | null): number` — tylko zapis dziesiętny dodatniej liczby całkowitej (`/^[1-9]\d{0,5}$/`) daje tę liczbę; wszystko inne (brak, pusty, `0`, `-1`, `1.5`, `abc`, `2abc`, bardzo długie) → `1`.
- `pageCount(total: number, pageSize: number): number` — min. `1` (pusta lista ma jedną stronę).
- `clampPage(page: number, count: number): number` — do zakresu `1..count`.
- `workoutsListPath(page: number, params?: { notice?: string; error?: string }): string` — `/workouts` z `page` tylko dla strony > 1, potem `notice` / `error`; np. `(1, { notice: "updated" })` → `/workouts?notice=updated`, `(3, { notice: "deleted" })` → `/workouts?page=3&notice=deleted`, `(1)` → `/workouts`.
- Testy: wszystkie przypadki `parsePageParam` powyżej, `pageCount` dla 0/1/4/5/8/9, `clampPage` poniżej i powyżej zakresu, `workoutsListPath` dla strony 1 i > 1 z każdym parametrem.

#### 2. Serwis

**File**: `src/lib/services/workouts.ts`

**Intent**: Pobranie jednej strony treningów biegacza z liczbą wszystkich, bez ruszania `listWorkouts`.

**Contract**: `listWorkoutsPage(supabase, userId, requestedPage, pageSize): Promise<{ workouts: Workout[]; page: number; pageCount: number; total: number }>` — `page` to strona po przycięciu (`clampPage`). Filtr `user_id` jak w `listWorkouts` (obrona w głąb obok RLS), kolejność patrz „Critical Implementation Details”. Błąd zapytania → wyjątek jak w pozostałych funkcjach.

#### 3. Komponent nawigacji

**File**: `src/components/workouts/WorkoutsPagination.astro` (nowy)

**Intent**: Nawigacja pod listą; renderuje się tylko przy `pageCount > 1`.

**Contract**: props `page`, `pageCount`. `<nav aria-label="Stronicowanie treningów">` z: „Nowsze” (link do `workoutsListPath(page - 1)`, `rel="prev"`), „Strona X z Y” (`aria-current="page"` nie dotyczy — zwykły tekst), „Starsze” (link do `workoutsListPath(page + 1)`, `rel="next"`). Nieaktywny kierunek to nie-link (`<span aria-disabled="true">`) o tym samym wyglądzie, ale przygaszony, żeby układ się nie przesuwał. Linki przez `buttonVariants({ variant: "outline", size: "sm" })`, kolory tylko z ról (`text-muted-foreground` itd.). Dodać do `GUARDED_FILES` w `scripts/check-ui-literals.mjs`.

#### 4. Strona listy

**File**: `src/pages/workouts/index.astro`

**Intent**: Lista czyta `?page=`, pobiera jedną stronę i pokazuje nawigację.

**Contract**: `parsePageParam(Astro.url.searchParams.get("page"))` → `listWorkoutsPage(…, WORKOUTS_PAGE_SIZE)`. Pusty stan (`total === 0`) i błąd wczytania bez zmian. `<WorkoutsPagination>` pod `<ul>`.

#### 5. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Strażnik, że zły i za duży `?page=` nie psują listy.

**Contract**: po dodaniu treningu: `/workouts?page=abc` → 200 i zawiera znacznik treningu; `/workouts?page=99` → 200 i zawiera znacznik treningu. Bez nawigacji przy jednym treningu (body nie zawiera „Stronicowanie treningów”).

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi (w tym `pagination.test.ts`)
- `npm run lint:ui` przechodzi z `WorkoutsPagination.astro` w `GUARDED_FILES`
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym `?page=abc` i `?page=99`

#### Manual Verification:

- Przy 9 treningach: strona 1 pokazuje 4 najnowsze, strona 3 jeden najstarszy; „Strona X z Y” i nieaktywne „Nowsze”/„Starsze” na krańcach się zgadzają
- `?page=abc` pokazuje stronę 1, `?page=99` ostatnią; oznaczenie „Liczy się do oceny” i ocena na `/target-race` takie same jak przed zmianą

**Implementation Note**: Po fazie i zielonej weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przed fazą 2.

---

## Phase 2: Powrót na tę samą stronę i `/dev/ui`

### Overview

Edycja i usunięcie wracają na stronę, z której biegacz przyszedł; kitchen sink pokazuje stany nawigacji.

### Changes Required:

#### 1. Akcje na liście

**File**: `src/components/workouts/WorkoutActions.astro`, `src/components/workouts/DeleteWorkoutButton.tsx`, `src/pages/workouts/index.astro`

**Intent**: Link „Edytuj” i formularz usunięcia niosą bieżącą stronę.

**Contract**: `WorkoutActions` dostaje opcjonalny `page` (domyślnie 1) i przekazuje go dalej. „Edytuj” → `/workouts/<id>/edit?page=N` (bez parametru dla N = 1). `DeleteWorkoutButton` dostaje opcjonalny `page`; `action` → `/api/workouts/<id>/delete?page=N` (bez parametru dla N = 1). Lista przekazuje przyciętą `page` z `listWorkoutsPage`.

#### 2. Strona edycji

**File**: `src/pages/workouts/[id]/edit.astro`

**Intent**: Strona edycji pamięta stronę listy.

**Contract**: `page = parsePageParam(searchParams.get("page"))`; `WorkoutForm` `action` → `/api/workouts/<id>?page=N` (bez parametru dla N = 1); „Anuluj” i „Wróć” → `workoutsListPath(page)`.

#### 3. Trasy

**File**: `src/pages/api/workouts/[id].ts`, `src/pages/api/workouts/[id]/delete.ts`

**Intent**: Przekierowania po akcji wracają na tę samą stronę.

**Contract**: `page = parsePageParam(context.url.searchParams.get("page"))` (ta sama walidacja co na liście, nigdy surowy tekst z adresu w `Location`). Sukces → `workoutsListPath(page, { notice })`; błąd listy (`notFound`, `deleteFailed`) → `workoutsListPath(page, { error })`; błąd formularza edycji → `/workouts/<id>/edit?error=<kod>` plus `&page=N` dla N > 1. Za duży numer przycina dopiero lista (np. po usunięciu jedynego treningu z ostatniej strony). `src/pages/api/workouts.ts` (dodanie) bez zmian.

#### 4. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Strażnik kontraktu powrotu.

**Contract**: zapis edycji z `?page=2` → 302 na dokładnie `/workouts?page=2&notice=updated`; usunięcie z `?page=abc` → 302 na `/workouts?notice=deleted` (zły numer = strona 1, bez parametru). Istniejące sprawdzenia (strona 1) bez zmian.

#### 5. Kitchen sink

**File**: `src/pages/dev/ui.astro`

**Intent**: Stany nawigacji do przeglądu wizualnego.

**Contract**: w sekcji „Lista treningów (/workouts)” podsekcja „stronicowanie” z `WorkoutsPagination` dla: pierwszej strony (1 z 3), środkowej (2 z 3), ostatniej (3 z 3). Hover i focus-visible na linkach sprawdzane ręcznie. Zrzuty: desktop i 375 px w `context/changes/workouts-pagination/screenshots/`.

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi
- `npm run lint:ui` przechodzi
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym powrót na `?page=2` po edycji i strona 1 po usunięciu z `?page=abc`
- Zrzuty `/dev/ui` i `/workouts` (desktop, 375 px) zapisane w `context/changes/workouts-pagination/screenshots/`

#### Manual Verification:

- Edycja treningu ze strony 2: zapis i „Anuluj” wracają na stronę 2 z komunikatem; błąd walidacji zostawia na edycji, a potem zapis nadal wraca na stronę 2
- Usunięcie jedynego treningu z ostatniej strony pokazuje nową ostatnią stronę z komunikatem „Trening usunięty.”
- Nawigacja z klawiatury (Tab, widoczny fokus), czytelna na 375 px

---

## Testing Strategy

### Unit Tests:

- `src/lib/pagination.test.ts`: `parsePageParam` (brak, pusty, 0, ujemne, ułamek, litery, cyfry z literami, bardzo długie, poprawne), `pageCount` (0 → 1, granice wielokrotności 4), `clampPage`, `workoutsListPath` (strona 1 bez `page`, kolejność parametrów, `notice` i `error`).

### Integration Tests:

- Smoke: `?page=abc`, `?page=99`, powrót po edycji z `?page=2`, powrót po usunięciu z `?page=abc`; istniejące sprawdzenia strony 1 bez zmian.

### Manual Testing Steps:

1. Dodaj 9 treningów lokalnie; przejdź strony 1 → 3 → 1 przez „Starsze” / „Nowsze”.
2. Na stronie 2 edytuj trening (najpierw z błędem walidacji, potem poprawnie); sprawdź powrót na stronę 2.
3. Na stronie 3 usuń jedyny trening; sprawdź, że widać stronę 2 z komunikatem.
4. Porównaj ocenę na `/target-race` przed i po zmianie.

## Performance Considerations

Dwa krótkie zapytania na wejście na listę (licznik + strona) zamiast jednego pełnego; przy rosnącej liczbie treningów to mniej danych niż dziś.

## Migration Notes

Brak — bez zmian w bazie.

## References

- Lista: `src/pages/workouts/index.astro`, serwis: `src/lib/services/workouts.ts:33`
- Ocena gotowości (nie ruszać): `src/pages/target-race/index.astro:32`
- Wzorzec białej listy parametrów: `src/lib/notices.ts`, `src/lib/routes.ts`
- Poprzednia zmiana listy: `context/archive/2026-11-25-edit-delete-workouts/plan.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Stronicowana lista

#### Automated

- [x] 1.1 `npm test` przechodzi (w tym `pagination.test.ts`) — 000373b
- [x] 1.2 `npm run lint:ui` przechodzi z `WorkoutsPagination.astro` w `GUARDED_FILES` — 000373b
- [x] 1.3 `npm run build:gated` przechodzi — 000373b
- [x] 1.4 Lokalny pełny smoke przechodzi, w tym `?page=abc` i `?page=99` — 000373b

#### Manual

- [x] 1.5 Przy 9 treningach strony i krańce nawigacji się zgadzają — 000373b
- [x] 1.6 `?page=abc` → strona 1, `?page=99` → ostatnia; oznaczenie i ocena bez zmian — 000373b

### Phase 2: Powrót na tę samą stronę i `/dev/ui`

#### Automated

- [x] 2.1 `npm test` przechodzi — 4eb823f
- [x] 2.2 `npm run lint:ui` przechodzi — 4eb823f
- [x] 2.3 `npm run build:gated` przechodzi — 4eb823f
- [x] 2.4 Lokalny pełny smoke przechodzi, w tym powrót na `?page=2` po edycji i strona 1 po usunięciu z `?page=abc` — 4eb823f
- [x] 2.5 Zrzuty `/dev/ui` i `/workouts` (desktop, 375 px) zapisane w `context/changes/workouts-pagination/screenshots/` — 4eb823f

#### Manual

- [x] 2.6 Edycja ze strony 2 (zapis, Anuluj, błąd walidacji) wraca na stronę 2 — 4eb823f
- [x] 2.7 Usunięcie jedynego treningu z ostatniej strony pokazuje nową ostatnią stronę z komunikatem — 4eb823f
- [x] 2.8 Nawigacja z klawiatury i czytelność na 375 px — 4eb823f
