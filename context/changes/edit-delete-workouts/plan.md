# Edycja i usuwanie treningów (S-04): plan implementacji

## Overview

Biegacz poprawia swój trening na `/workouts/[id]/edit` (ten sam formularz i te same reguły co przy dodawaniu) albo usuwa go z listy po potwierdzeniu w dwóch krokach. Po akcji widzi komunikat na liście, a ocena gotowości na `/target-race` od razu uwzględnia zmianę (liczy się przy każdym wejściu). RLS pozwala zmieniać i usuwać wyłącznie własne treningi.

## Current State Analysis

- `supabase/migrations/20261123133226_create_workouts.sql`: grant `select, insert` dla `authenticated`, polityki RLS tylko select i insert; komentarz „Polityki update/delete dojdą w S-04”. Wzorzec column-limited update i polityk per operacja: `supabase/migrations/20261124145154_create_target_races.sql:63-89`.
- `src/lib/services/workouts.ts`: `listWorkouts`, `createWorkout`, mapper `toWorkout`, `WORKOUT_COLUMNS`, błąd → `throw new Error("<fn> failed: …")`.
- `src/pages/api/workouts.ts`: `prerender = false`, sprawdza `locals.user`, `createWorkoutSchema(today)` + `workoutFormValuesFromFormData`, `?error=<klucz>` (`workoutErrorCode`), sukces → `/workouts`.
- `src/components/workouts/WorkoutForm.tsx` (+ `useWorkoutForm`): `action="/api/workouts"` na sztywno, brak wartości początkowych, przycisk „Dodaj”/„Zapisywanie...”. Wzorzec `initialValues`: `TargetRaceForm` i `src/pages/target-race/edit.astro` (odczyt przed formularzem, bez formularza przy błędzie odczytu).
- `src/components/workouts/WorkoutListItem.astro`: pusty slot `actions` (przygotowany na S-04). `src/pages/workouts/index.astro`: lista, `ServerError` przy błędzie odczytu.
- `src/components/ui/`: badge, button, card, input, label — brak dialogu.
- `src/lib/routes.ts`: `PROTECTED_ROUTES` obejmuje `/workouts` i podstrony (S-05) — `/workouts/[id]/edit` chroniona bez zmian, powrót po logowaniu działa.
- `src/lib/validation/workout.ts`: `WORKOUT_ERRORS`, `workoutErrorCode`, `workoutErrorMessage` (S-05).
- Deploy (lessons + archiwum `log-workouts`/`set-target-race`): migracja na produkcję `npx supabase db push` **za zgodą człowieka przed merge**; migracja addytywna (expand).

## Desired End State

- Migracja dodaje grant `update (workout_date, distance_km, elevation_gain_m, duration_seconds)` i `delete` dla `authenticated` oraz polityki `workouts_update_own_authenticated` (using + with check `user_id = (select auth.uid())`) i `workouts_delete_own_authenticated`.
- `getWorkout`, `updateWorkout`, `deleteWorkout` w serwisie; trasy `POST /api/workouts/[id]` (zapis) i `POST /api/workouts/[id]/delete`.
- Przy każdym treningu na `/workouts`: link „Edytuj” i przycisk „Usuń” z potwierdzeniem w miejscu.
- `/workouts/[id]/edit`: formularz z danymi treningu; cudzy/nieistniejący/niepoprawny id → 404.
- Po zapisie/usunięciu `/workouts?notice=updated|deleted` → „Trening zapisany.” / „Trening usunięty.” (biała lista, rola success).
- Ocena gotowości po edycji/usunięciu od razu inna (bez zmian w kodzie oceny).

### Decyzje (ustalone w planowaniu)

- **Edycja:** osobna strona `/workouts/[id]/edit`, ten sam `WorkoutForm`.
- **Usuwanie:** dwa kroki w miejscu (wyspa React, bez nowej zależności); bez JS przycisk nic nie robi (nie usuwa przypadkiem).
- **Komunikat:** `?notice=updated|deleted` z białej listy, jak `?error=`.
- **Reguły daty przy edycji:** te same co przy dodawaniu (`createWorkoutSchema`).
- **Trasy** (implementacja): `POST /api/workouts/[id]`, `POST /api/workouts/[id]/delete` (natywne formularze znają tylko POST); `id` walidowane jako UUID (zod), niepoprawne → 404.
- **Cudzy trening:** RLS zwraca 0 wierszy → strona 404, trasa zapisu/usunięcia → `/workouts?error=notFound` (nie ujawnia, czy trening istnieje).

## What We're NOT Doing

- Cofania usunięcia (undo) ani kosza.
- Edycji `created_at` / `user_id`; edycji wielu treningów naraz.
- Okna dialogowego shadcn (decyzja: potwierdzenie w miejscu).
- Zmian w regule oceny (`src/lib/readiness.ts`).
- Usuwania konta (S-06).

## Implementation Approach

Najpierw uprawnienia i API z testem izolacji w smoke (faza 1) — bez UI, więc bezpieczne do sprawdzenia curl/smoke. Potem edycja na istniejącym formularzu (faza 2), na końcu usuwanie z potwierdzeniem, komunikaty i strażnicy (faza 3). Każda faza dotyka tras API → lokalny pełny smoke (procedura z `lessons.md`).

## Critical Implementation Details

- **Kolejność wdrożenia:** migracja z fazy 1 na produkcyjny Supabase (`npx supabase db push`, za zgodą człowieka) **przed merge** — bez grantów update/delete trasy na produkcji zwrócą błąd zapisu.
- **RLS a „brak wiersza”:** `update`/`delete` cudzego wiersza nie zwraca błędu, tylko 0 wierszy — serwis musi to wykryć (`.select().maybeSingle()` / liczba zmienionych wierszy) i zwrócić `null`/`false`, a trasa → `notFound`.
- **Smoke izolacji:** drugi biegacz próbuje edytować i usunąć trening pierwszego → przekierowanie z `?error=notFound`, a trening pierwszego bez zmian (sprawdzone ponownie jako pierwszy biegacz).

## Faza 1: Baza i serwis

### Overview

Uprawnienia update/delete tylko dla właściciela, funkcje serwisu i trasy API.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_workouts_update_delete.sql` (nowy)

**Intent**: Twarda reguła RLS: granularne polityki per operacja i rola; update tylko pól treningu.

**Contract**: `grant update (workout_date, distance_km, elevation_gain_m, duration_seconds), delete on public.workouts to authenticated`; polityki `workouts_update_own_authenticated` (`for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))`) i `workouts_delete_own_authenticated` (`for delete to authenticated using (user_id = (select auth.uid()))`). Komentarz nagłówka w stylu migracji `create_workouts`.

#### 2. Serwis

**File**: `src/lib/services/workouts.ts`, `src/types.ts`

**Intent**: Operacje na jednym treningu z wykryciem „brak wiersza” (RLS).

**Contract**: `getWorkout(supabase, id): Promise<Workout | null>`; `updateWorkout(supabase, id, command: CreateWorkoutCommand): Promise<Workout | null>` (`null` = brak wiersza / cudzy); `deleteWorkout(supabase, id): Promise<boolean>` (`false` = brak wiersza). Błąd Supabase → `throw` jak w `createWorkout`. Typ `UpdateWorkoutCommand = CreateWorkoutCommand`.

#### 3. Trasy API

**File**: `src/pages/api/workouts/[id].ts`, `src/pages/api/workouts/[id]/delete.ts` (nowe), `src/lib/validation/workout.ts`

**Intent**: Zapis i usunięcie przez natywne formularze, z tą samą walidacją i kodami.

**Contract**: obie `prerender = false`, `POST`, sprawdzają `locals.user` (brak → `/auth/signin`); `id` przez `z.uuid()` (niepoprawne → `/workouts?error=notFound`). Zapis: `createWorkoutSchema(todayInAppZone())`, błąd walidacji → `/workouts/<id>/edit?error=<klucz>`, `null` z serwisu → `/workouts?error=notFound`, sukces → `/workouts?notice=updated`. Usunięcie: `false` → `/workouts?error=notFound`, sukces → `/workouts?notice=deleted`. Błąd Supabase → log + `?error=saveFailed` / `deleteFailed`. Nowe klucze w `WORKOUT_ERRORS`: `notFound` („Nie znaleziono treningu.”), `deleteFailed` („Nie udało się usunąć treningu. Spróbuj ponownie.”).

#### 4. Smoke

**File**: `scripts/smoke.mjs`

**Contract**: full, po dodaniu treningu: odczyt jego `id` z listy (np. z linku `/workouts/<id>/edit` — w fazie 1 tymczasowo z odpowiedzi strony lub dedykowanego znacznika; docelowo z linku „Edytuj” z fazy 2); „edit workout saves and redirects” → `302 /workouts?notice=updated`; „second runner cannot edit first runner's workout” → `302 /workouts?error=notFound`; „second runner cannot delete …” → to samo; „first runner's workout unchanged”; „delete workout removes it” → `302 /workouts?notice=deleted` i lista bez treningu.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnym Supabase (`npx supabase db reset` lub `migration up`) bez błędów
- `npm test` przechodzi (testy kluczy `notFound`/`deleteFailed`)
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym kroki edycji, usunięcia i izolacji

#### Manual Verification:

- Przegląd migracji (granty i polityki per operacja)

**Implementation Note**: Po zielonych kontrolach zatrzymaj się na ręczne potwierdzenie.

---

## Faza 2: Edycja

### Overview

Formularz treningu w trybie edycji i strona `/workouts/[id]/edit`.

### Changes Required:

#### 1. Formularz

**File**: `src/components/workouts/WorkoutForm.tsx`, `src/components/hooks/useWorkoutForm.ts` (lub tam, gdzie żyje hook)

**Intent**: Jeden formularz do dodawania i edycji.

**Contract**: propsy `initialValues?: WorkoutFormValues`, `action?: string` (domyślnie `/api/workouts`), `submitLabel?`/`pendingText?` (domyślnie „Dodaj”/„Zapisywanie...”; edycja: „Zapisz zmiany”/„Zapisywanie...”), ikona edycji. Hook przyjmuje wartości początkowe. Dodawanie bez zmian.

#### 2. Strona edycji

**File**: `src/pages/workouts/[id]/edit.astro` (nowy), `src/lib/format.ts` (jeśli potrzebna funkcja odwrotna dla wartości formularza)

**Intent**: Edycja treningu, spójna z `/workouts/new` i `/target-race/edit`.

**Contract**: `getWorkout`; niepoprawne id / `null` → `404`; błąd odczytu → `ServerError` + „Wróć” bez formularza (jak `target-race/edit`); wartości formularza: data, dystans z przecinkiem, przewyższenie, czas `formatDuration` (pusty dla `null`); `?error=` przez `workoutErrorMessage`; `Card`, h1 „Edytuj trening”, link „Anuluj” do `/workouts`; tytuł „Edytuj trening — RunLog”.

#### 3. Link na liście

**File**: `src/pages/workouts/index.astro`, `src/components/workouts/WorkoutListItem.astro` (slot `actions`)

**Contract**: w slocie `actions` link „Edytuj” (`text-link`, `aria-label` z datą treningu, np. „Edytuj trening z 23 lis 2026”).

#### 4. Smoke

**File**: `scripts/smoke.mjs`

**Contract**: id treningu czytany z linku „Edytuj”; „edit page shows the workout” → `200`, `bodyIncludes` daty/dystansu; „edit page 404 for other runner” → `404`.

### Success Criteria:

#### Automated Verification:

- `npm test` i `npm run build:gated` przechodzą
- Lokalny pełny smoke przechodzi, w tym strona edycji i 404 dla cudzego treningu

#### Manual Verification:

- Edycja treningu z listy: dane wypełnione, zmiana zapisuje się, ocena na `/target-race` się zmienia
- Strona edycji na 375 px i desktopie spójna z `/workouts/new`

**Implementation Note**: Po zielonych kontrolach zatrzymaj się na ręczne potwierdzenie.

---

## Faza 3: Usuwanie i komunikaty

### Overview

Usuwanie z potwierdzeniem w miejscu, komunikaty po akcji, strażnicy.

### Changes Required:

#### 1. Przycisk usuwania

**File**: `src/components/workouts/DeleteWorkoutButton.tsx` (nowy), `src/pages/workouts/index.astro`

**Intent**: Usunięcie nie dzieje się przypadkiem.

**Contract**: wyspa `client:load`; stan 1: przycisk „Usuń” (`buttonVariants({ variant: "ghost", size: "sm" })`, `aria-label` z datą); stan 2: tekst „Usunąć ten trening?” + formularz `POST /api/workouts/<id>/delete` z przyciskiem „Usuń” (`destructive`, `pending` przez `useSubmitPending`) i „Anuluj” (wraca do stanu 1, fokus wraca na „Usuń”); fokus na przycisku potwierdzenia po przejściu do stanu 2. Tokeny, bez literałów.

#### 2. Komunikaty

**File**: `src/lib/notices.ts` (nowy, + test), `src/pages/workouts/index.astro`

**Intent**: Biegacz widzi skutek akcji.

**Contract**: `workoutNoticeMessage(code: string | null): string | null` — `updated` → „Trening zapisany.”, `deleted` → „Trening usunięty.”, inne → `null` (biała lista, `Object.hasOwn`). Na `/workouts` komunikat z rolą `success` i `role="status"`; `?error=notFound`/`deleteFailed` przez `workoutErrorMessage` + `ServerError`.

#### 3. Kitchen sink, strażnicy, reguła

**File**: `src/pages/dev/ui.astro`, `scripts/check-ui-literals.mjs`, `CLAUDE.md`, `context/changes/edit-delete-workouts/screenshots/`

**Contract**: `/dev/ui`: pozycja listy z akcjami (Edytuj, Usuń w obu stanach), komunikaty `updated`/`deleted`, błąd `notFound`; `GUARDED_FILES` + `src/pages/workouts/[id]/edit.astro`, `src/components/workouts/DeleteWorkoutButton.tsx`; `CLAUDE.md`: `?notice=` jak `?error=` (biała lista), usuwanie przez `DeleteWorkoutButton`; zrzuty: lista z akcjami, potwierdzenie, komunikat, strona edycji (desktop + 375 px).

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi (`notices.test.ts`)
- `npm run lint:ui` zgłasza 26 pilnowanych plików
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym „deleted” → komunikat na liście
- Zrzuty zapisane w `context/changes/edit-delete-workouts/screenshots/`

#### Manual Verification:

- Usunięcie z listy: „Usuń” → potwierdzenie → trening znika, komunikat „Trening usunięty.”, ocena na `/target-race` się zmienia
- „Anuluj” przywraca stan i fokus; obsługa z klawiatury
- `/workouts?notice=Dowolny%20tekst` nie pokazuje tekstu

**Implementation Note**: Po zielonych kontrolach przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- Klucze `notFound`/`deleteFailed` w mapie błędów; `workoutNoticeMessage` (biała lista, wstrzyknięty tekst → `null`).

### Integration Tests:

- Lokalny pełny smoke po każdej fazie (procedura z `lessons.md`), w tym izolacja między biegaczami; po deployu readonly smoke na produkcji.

### Manual Testing Steps:

1. Edycja treningu → komunikat → ocena na `/target-race` inna.
2. Usunięcie z potwierdzeniem → komunikat → ocena inna.
3. Drugi biegacz: `/workouts/<id-pierwszego>/edit` → 404.

## Performance Considerations

Brak istotnych (operacje na jednym wierszu po kluczu głównym).

## Migration Notes

Migracja addytywna (expand): granty i polityki. Na produkcję `npx supabase db push` za zgodą człowieka **przed merge**. Rollback: `revoke update, delete` + `drop policy` (nowa migracja).

## References

- Roadmap S-04: `context/foundation/roadmap.md` (`### S-04`)
- Migracje: `supabase/migrations/20261123133226_create_workouts.sql`, `20261124145154_create_target_races.sql`
- Wzorzec edycji: `src/pages/target-race/edit.astro`, `src/components/target-race/TargetRaceForm.tsx`
- Kody `?error=` i `next`: `context/archive/2026-11-25-protected-pages-return/`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baza i serwis

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnym Supabase bez błędów — a468d6b
- [x] 1.2 `npm test` przechodzi (klucze `notFound`/`deleteFailed`) — a468d6b
- [x] 1.3 `npm run build:gated` przechodzi — a468d6b
- [x] 1.4 Lokalny pełny smoke przechodzi, w tym edycja, usunięcie i izolacja — a468d6b

#### Manual

- [x] 1.5 Przegląd migracji (granty i polityki per operacja) — a468d6b

### Phase 2: Edycja

#### Automated

- [x] 2.1 `npm test` i `npm run build:gated` przechodzą — 5be0c43
- [x] 2.2 Lokalny pełny smoke przechodzi, w tym strona edycji i 404 dla cudzego treningu — 5be0c43

#### Manual

- [x] 2.3 Edycja z listy zapisuje się, ocena na `/target-race` się zmienia — 5be0c43
- [x] 2.4 Strona edycji spójna z `/workouts/new` (desktop, 375 px) — 5be0c43

### Phase 3: Usuwanie i komunikaty

#### Automated

- [x] 3.1 `npm test` przechodzi (`notices.test.ts`) — c98978d
- [x] 3.2 `npm run lint:ui` zgłasza 26 pilnowanych plików — c98978d
- [x] 3.3 `npm run build:gated` przechodzi — c98978d
- [x] 3.4 Lokalny pełny smoke przechodzi, w tym komunikat po usunięciu — c98978d
- [x] 3.5 Zrzuty zapisane w `context/changes/edit-delete-workouts/screenshots/` — c98978d

#### Manual

- [x] 3.6 Usunięcie z potwierdzeniem, komunikat, ocena się zmienia — c98978d
- [x] 3.7 „Anuluj” przywraca stan i fokus; obsługa z klawiatury — c98978d
- [x] 3.8 `/workouts?notice=Dowolny%20tekst` nie pokazuje tekstu — c98978d

> **Addendum (impl-review F1):** 3.2 — `lint:ui` zgłasza 28 pilnowanych plików: 26 z planu + `WorkoutActions.astro` i `WorkoutNotice.astro` (wydzielone w fazie 3, oba pilnowane).

> **Addendum (impl-review F2) — odstępstwa od planu, wprowadzone w implementacji:**
>
> - `WorkoutActions.astro` (link „Edytuj” + `DeleteWorkoutButton`) i `WorkoutNotice.astro` (komunikat `--success`, `role="status"`) — wydzielone, żeby lista i `/dev/ui` renderowały to samo.
> - `useConfirmStep` w `src/components/hooks/` — fokus w dwóch krokach (reguła hooków z `CLAUDE.md`); `DeleteWorkoutButton` ma prop `initialConfirming` używany tylko przez `/dev/ui`.
> - `WorkoutForm` wybiera etykietę i ikonę przez `editing = initialValues !== undefined` („Zapisz zmiany” / „Zapisz trening”) zamiast propsów `submitLabel`/`pendingText`; domyślna etykieta dodawania to istniejące „Zapisz trening”, nie „Dodaj”.
> - `/workouts` renderuje każdy klucz `?error=` z `WORKOUT_ERRORS` (biała lista), nie tylko `notFound`/`deleteFailed`.
> - Trasa zapisu: nieczytelne dane formularza → `invalidForm`; błąd Supabase → `/workouts/<id>/edit?error=saveFailed`.
> - Smoke ponad plan: 404 dla błędnego id, odrzucenie przyszłej daty przy edycji, „Usuń” na liście, komunikat `updated`, ignorowanie wstrzykniętego `?notice=`.
