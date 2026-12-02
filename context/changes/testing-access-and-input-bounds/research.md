---
date: 2026-12-02T14:46:54Z
researcher: radoslaw.baszko (z agentem Claude Code)
git_commit: b1944d1
branch: docs/test-plan-phase-2
repository: rbaszko/runlog
topic: "Faza 2 planu testów: granice dostępu i wejścia (ryzyka #6, #7)"
tags: [research, testing, rls, supabase, validation, security, test-plan]
status: complete
last_updated: 2026-12-02
last_updated_by: radoslaw.baszko (z agentem Claude Code)
---

# Research: Faza 2 planu testów — granice dostępu i wejścia

**Date**: 2026-12-02T14:46:54Z
**Researcher**: radoslaw.baszko (z agentem Claude Code)
**Git Commit**: b1944d1 (branch `docs/test-plan-phase-2`, niezacommitowane zmiany tylko w `context/`)
**Branch**: docs/test-plan-phase-2
**Repository**: rbaszko/runlog

## Research Question

Ugruntować w kodzie ryzyka #6 (izolacja danych biegacza, RLS, kaskada przy usunięciu konta) i #7 (walidacja wejścia po stronie serwera, odbijanie `?error=` / `?notice=` / `next`) z `context/foundation/test-plan.md` §2: gdzie może pęknąć ochrona, co już pokrywają testy jednostkowe i smoke, jaka jest najtańsza warstwa testu i czy wskazówki planu wymagają korekty.

## Summary

1. **Tabele biegacza: dokładnie 2** w schemacie `public` — `workouts` i `target_races` (4 migracje w `supabase/migrations/`; katalog lokalnej bazy potwierdza: obie `relrowsecurity = t`, obie z FK `user_id → auth.users` `on delete cascade`). Polityki per operacja dla roli `authenticated`; `anon` ma odebrane wszystkie uprawnienia.
2. **Ryzyko #6 — założenie planu „smoke sprawdza treningi, więc reszta też jest chroniona” jest częściowo fałszywe w ciekawy sposób.** Serwisy filtrują jawnie po `user_id` przy listach i biegu (`src/lib/services/workouts.ts:38`, `src/lib/services/target-race.ts:37`), więc kroki smoke „drugi biegacz nie widzi…” przeszłyby **nawet bez polityk select** — filtr aplikacji maskuje RLS. Smoke dowodzi RLS tylko tam, gdzie aplikacja nie ma filtra: odczyt/zmiana/usunięcie treningu po `id` (`getWorkout`, `updateWorkout`, `deleteWorkout`). Kaskady przy usunięciu konta smoke nie może sprawdzić (po usunięciu konta aplikacja nie widzi niczego). Brak też jakiejkolwiek ochrony przed regresją „nowa tabela bez RLS/kaskady”.
3. **Najtańsza warstwa dla #6: testy SQL (pgTAP) przez `supabase test db`** na lokalnej bazie — pgTAP 1.3.3 jest dostępny w lokalnym Postgresie, katalogu `supabase/tests/` jeszcze nie ma, a job `smoke` w CI już uruchamia lokalny Supabase. Testy SQL sprawdzają RLS bezpośrednio (bez filtra aplikacji), kaskadę i katalog (każda tabela `public` z RLS i FK kaskadowym).
4. **Ryzyko #7 — odbijanie parametrów jest już dobrze pokryte.** Każde miejsce czytające `?error=`, `?notice=` i `next` (13 odczytów w `src/pages` i `src/middleware.ts`) przechodzi przez funkcję z listy dozwolonych albo `safeNextPath`; te funkcje mają testy jednostkowe, a smoke sprawdza wstrzyknięcie tekstu na 3 stronach i zewnętrzny `next`. **Realna luka #7 to granice pól**: schematy `createWorkoutSchema` i `createTargetRaceSchema` mają 15 i 14 kodów błędów pól (plus 4 i 2 kody formularza/tras), a testy sprawdzają z nich tylko `dateInFuture` i `raceDateInPast`.
5. **Druga ścieżka obejścia walidacji**: biegacz może wołać PostgREST bezpośrednio swoim tokenem, z pominięciem zod. Wtedy jedyną barierą są ograniczenia `check` w bazie — są zgodne z limitami zod dla dystansu, przewyższenia, czasu, daty ≥ 2000-01-01 i długości nazwy biegu, ale **nie** dla „data treningu nie z przyszłości” ani „data biegu nie z przeszłości / ≤ 3 lata naprzód” (tylko w aplikacji). Skutek dotyczy wyłącznie własnych danych biegacza i reguła pomija przyszłe treningi — to nie defekt do testu, tylko udokumentowana granica.

## Detailed Findings

### Ryzyko #6 — izolacja danych i kaskada

**Schemat i polityki** (`supabase/migrations/`):

| Tabela         | RLS | select                                         | insert            | update                                                                      | delete                          | FK `user_id`                  |
| -------------- | --- | ---------------------------------------------- | ----------------- | --------------------------------------------------------------------------- | ------------------------------- | ----------------------------- |
| `workouts`     | tak | own (`20261123133226_create_workouts.sql`)     | own, `with check` | own, kolumny bez `user_id` (`20261125120000_workouts_update_delete.sql`)    | own                             | `on delete cascade`           |
| `target_races` | tak | own (`20261124145154_create_target_races.sql`) | own, `with check` | own `using` + `with check`, grant obejmuje `user_id` (potrzebny do upsertu) | brak polityki i grantu — celowo | `on delete cascade`, `unique` |

- `revoke all … from anon, authenticated` przed jawnymi grantami — w obu migracjach tabel.
- `public.delete_own_account()` (`20261125130000_delete_own_account.sql`): `security definer`, `search_path = ''`, bez argumentów, usuwa `auth.uid()`; `execute` odebrane `public` i `anon`, nadane `authenticated`. Dane znikają kaskadą.
- `target_races`: upsert biegacza B z cudzym `user_id` musi zostać odrzucony przez `with check` insertu/update — dziś nieosiągalne przez aplikację (`upsertTargetRace` bierze `user.id` z sesji, `src/pages/api/target-race.ts:42`), ale osiągalne bezpośrednim wywołaniem PostgREST.

**Co już testuje smoke** (`scripts/smoke.mjs`, uruchamiany w CI z lokalnym Supabase):

| Krok                                                  | Linia    | Czy dowodzi RLS?                                                                                      |
| ----------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------- |
| drugi biegacz nie widzi treningu pierwszego na liście | 297      | **nie** — `listWorkoutsPage` filtruje `.eq("user_id", userId)` (`src/lib/services/workouts.ts:77,94`) |
| drugi biegacz nie widzi biegu pierwszego              | 302      | **nie** — `getTargetRace` filtruje `.eq("user_id", userId)` (`src/lib/services/target-race.ts:37`)    |
| strona edycji cudzego treningu → 404                  | 307      | tak — `getWorkout` bez filtra użytkownika (`src/lib/services/workouts.ts:131-142`)                    |
| nie może edytować cudzego treningu                    | 309      | tak — `updateWorkout` po `id` (`:145-166`)                                                            |
| nie może usunąć cudzego treningu                      | 318      | tak — `deleteWorkout` po `id` (`:169-176`)                                                            |
| usunięcie konta, potem logowanie niemożliwe           | 360, 377 | **nie** dla kaskady — nic nie sprawdza, że wiersze zniknęły                                           |

Wniosek: smoke chroni dziś select/update/delete po `id` w `workouts`; **select w obu tabelach, update i insert w `target_races`, kaskada, brak uprawnień `anon` i „każda tabela ma RLS”** nie mają testu, który by padł przy regresji.

**Najtańsza warstwa**: pgTAP przez `supabase test db` (pliki `supabase/tests/*.sql`). Test w transakcji przełącza rolę (`set local role authenticated` + `request.jwt.claims` z `sub` biegacza) i sprawdza bazę bez pośrednictwa aplikacji. Dostępność potwierdzona: `pg_available_extensions` → `pgtap 1.3.3` (lokalny `supabase_db`). CI: job `smoke` ma już `supabase start`; dojdzie krok `supabase test db`.

**Wskazówka planu — weryfikacja**: „prove … 0 rows on read, update and delete” — **potwierdzona i uściślona**: dla `target_races` delete nie istnieje (brak grantu → błąd uprawnień, nie 0 wierszy); dodać insert/upsert z cudzym `user_id` i brak uprawnień `anon`. „Must challenge: smoke checks workouts…” — **potwierdzona**, z precyzyjną przyczyną (filtr aplikacji maskuje select). „Avoid testing only through the UI” — **potwierdzona**; warstwa SQL jest tu tańsza od HTTP.

### Ryzyko #7 — walidacja wejścia i parametry

**Odbijanie parametrów** — wszystkie odczyty w `src/pages` i `src/middleware.ts` (grep `searchParams.get("error"|"notice"|"next")`, 13 trafień):

- `?error=` → `authErrorMessageForCode` (`auth/signin.astro:8`, `auth/signup.astro:8`), `workoutErrorMessage` (`workouts/index.astro:23`, `workouts/new.astro:12`, `workouts/[id]/edit.astro:20`), `targetRaceErrorMessage` (`target-race/edit.astro:18`), `accountErrorMessage` (`account.astro:14`; surowy kod w `:13` służy tylko do porównania z literałem `"emailMismatch"`, `:15`).
- `?notice=` → `workoutNoticeMessage` (`workouts/index.astro:22`), `accountNoticeMessage` (`index.astro:13`).
- `next` → `safeNextPath` (`auth/signin.astro:10`, `auth/signup.astro:10`, `auth/confirm-email.astro:8`, `middleware.ts:29`, trasy `api/auth/signin.ts:18`, `api/auth/signup.ts:18`).
- Trasy budują `?error=` wyłącznie z kodów: `workoutErrorCode` / `targetRaceErrorCode` z zapasowym `invalidForm` (`src/lib/validation/workout.ts:68-72`), `?page=` przez `parsePageParam` (`api/workouts/[id].ts:16`, `[id]/delete.ts:14`), id przez `z.uuid()` (`[id].ts:32`, `[id]/delete.ts:26`).

Testy: `src/lib/validation/error-codes.test.ts` (9), `src/lib/notices.test.ts` (7), `src/lib/auth-errors.test.ts` (8), `src/lib/validation/account.test.ts` (7), `src/lib/routes.test.ts` (10, w tym `//evil`, `@`, CR/LF, `../`); smoke: wstrzyknięty tekst `?error=` na logowaniu (107), `?notice=` na liście (219) i stronie głównej (371), zewnętrzny `next` (158), błędne dane logowania (132), zły id (230), przyszła data (224, 235), przeszła data biegu (273). **Wniosek: ta część #7 jest już chroniona na dwóch warstwach.**

**Granice pól** — schematy po stronie serwera:

- `createWorkoutSchema` (`src/lib/validation/workout.ts:34-53`: 15 kodów pól + `invalidForm`, `saveFailed`, `notFound`, `deleteFailed`): data wymagana / poprawna (np. 2026-02-30 odrzucona przez `addDays(value,0) !== value`, `:89`) / ≥ 2000-01-01 / ≤ dziś; dystans wymagany / liczba / ≤ 2 miejsca / > 0 / ≤ 1000; przewyższenie wymagane / całkowite ≥ 0 / ≤ 30 000; czas h:mm:ss lub mm:ss / > 0 / < 100 h.
- `createTargetRaceSchema` (`src/lib/validation/target-race.ts:34-49`: 14 kodów pól + `invalidForm`, `saveFailed`): nazwa ≤ 100 znaków i bez niedozwolonych znaków; data wymagana / poprawna / ≥ dziś / ≤ dziś + 1095 dni; dystans i przewyższenie jak w treningu.
- **Pokrycie testami**: tylko `dateInFuture` (`error-codes.test.ts:21`) i `raceDateInPast` (`:62`). Pozostałe granice (≈ 30 przypadków brzegowych) — bez testu.

**Zgodność z bazą (obejście zod przez bezpośredni PostgREST)**:

| Pole          | zod                      | `check` w bazie                       |
| ------------- | ------------------------ | ------------------------------------- |
| dystans       | > 0, ≤ 1000, ≤ 2 miejsca | `> 0 and <= 1000`, `numeric(6,2)`     |
| przewyższenie | całkowite 0–30 000       | `integer`, `>= 0 and <= 30000`        |
| czas          | > 0, < 360 000 s         | `> 0 and < 360000`                    |
| data treningu | ≥ 2000-01-01, ≤ dziś     | tylko `>= '2000-01-01'`               |
| nazwa biegu   | ≤ 100, dozwolone znaki   | tylko `char_length between 1 and 100` |
| data biegu    | ≥ dziś, ≤ dziś + 1095    | tylko `>= '2000-01-01'`               |

Różnice dotyczą wyłącznie własnych danych biegacza: przyszły trening reguła pomija (`src/lib/dates.ts:46`), miniona data biegu daje `race-passed`. Nie fałszują oceny innego biegacza — to granica do udokumentowania, nie test do napisania.

**Wskazówka planu — weryfikacja**: „routes reject out-of-range values with an allowlisted error code” — **potwierdzona; najtańsza warstwa to unit** na schematach (czyste moduły, `vitest.config.ts`), nie trasy HTTP — trasy tylko przekazują kod, co już pokrywa `error-codes.test.ts` + smoke. „?error=, ?notice=, next never reflect” — **już pokryte**; nie dublować. „Must challenge: browser form validation is enough” — **nietrafione**: walidacja serwera istnieje dla każdego pola; prawdziwe wyzwanie to brak testów jej granic i różnice zod/baza dla dat.

## Code References

- `supabase/migrations/20261123133226_create_workouts.sql` — tabela, granty, RLS select/insert, FK cascade
- `supabase/migrations/20261124145154_create_target_races.sql` — tabela, granty (update z `user_id`), RLS select/insert/update, brak delete
- `supabase/migrations/20261125120000_workouts_update_delete.sql` — RLS update/delete treningów
- `supabase/migrations/20261125130000_delete_own_account.sql` — `delete_own_account()`, `security definer`
- `src/lib/services/workouts.ts:34-48,67-108` — listy z filtrem `user_id`; `:131-176` — operacje po `id` bez filtra (RLS jedyną barierą)
- `src/lib/services/target-race.ts:33-44` — odczyt z filtrem `user_id`; upsert z `user.id` z sesji
- `src/lib/validation/workout.ts:34-53,68-72,84-130` — kody, mapowanie, pola
- `src/lib/validation/target-race.ts:10-12,34-49,84-100` — limity, kody, pola
- `src/lib/validation/error-codes.test.ts`, `src/lib/routes.test.ts`, `src/lib/notices.test.ts`, `src/lib/auth-errors.test.ts`, `src/lib/validation/account.test.ts` — istniejące testy #7
- `scripts/smoke.mjs:107-377` — kroki izolacji, wstrzyknięć i walidacji
- `.github/workflows/ci.yml` — job `smoke` z `supabase start`

## Architecture Insights

- **Dwie warstwy izolacji, z czego jedna maskuje drugą w testach przez aplikację**: jawny filtr `user_id` w serwisach to „obrona w głąb” (komentarz `src/lib/services/workouts.ts:5-8`), ale przez to testy HTTP nie odróżnią „RLS działa” od „RLS zniknęło” dla odczytów list. Tylko test na poziomie bazy rozdziela warstwy.
- **Strażnik katalogu jako test regresji struktury**: zapytanie do `pg_class`/`pg_constraint` (każda tabela `public` → `relrowsecurity` i FK `user_id` → `auth.users` z `on delete cascade`) zamienia regułę z `CLAUDE.md` („Always enable RLS…”, „new per-user table needs … on delete cascade”) w test, który padnie przy nowej tabeli bez ochrony — bez wiedzy, jaka to będzie tabela.
- **Wyrocznie**: dla #6 — migracje + reguły z `CLAUDE.md` i PRD (Guardrails, Access Control, FR-012); dla #7 — PRD/FR i komunikaty błędów w schematach (kody są kontraktem: trasy i strony je współdzielą).
- **Bezpieczeństwo uruchamiania**: testy SQL działają w transakcji z `rollback` (pgTAP) na lokalnej bazie — nie piszą na produkcji; `supabase test db` domyślnie celuje w lokalny kontener (nie w powiązany projekt), co trzeba utrzymać w planie (bez `--linked`).

## Historical Context (from prior changes)

- `context/archive/2026-11-25-edit-delete-workouts/` — decyzja: cudzy trening = 0 wierszy → `notFound`, bez ujawniania istnienia; smoke kroki 307–318.
- `context/archive/2026-11-25-delete-account/` — `delete_own_account()` z `security definer`, kaskada zamiast klucza `service_role` w Workerze.
- `context/archive/2026-11-25-protected-pages-return/` — `safeNextPath` i jego testy.
- `context/archive/2026-11-25-ui-auth/` — kody `?error=` zamiast tekstu.
- `context/archive/2026-12-02-testing-readiness-data-to-score/` — wzorzec scenariusza HTTP z bezpiecznikiem localhost/`.dev.vars` (faza 1).

## Related Research

- `context/archive/2026-12-02-testing-readiness-data-to-score/research.md` — faza 1 (ta sama infrastruktura CI: lokalny Supabase w jobie `smoke`).

## Open Questions

- **Gdzie uruchamiać testy SQL w CI**: nowy krok `supabase test db` w jobie `smoke` (Supabase już działa) czy osobny job — decyzja dla `/10x-plan`.
- **Czy dopisać do bazy brakujące `check` dla dat** (trening nie z przyszłości, bieg nie z przeszłości)? To zmiana schematu, nie test — poza zakresem fazy testowej; do decyzji produktowej (zależy od tego, czy „dziś” w bazie ma być w strefie Warsaw).
