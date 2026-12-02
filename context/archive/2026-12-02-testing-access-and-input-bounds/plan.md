# Testy izolacji danych i walidacji wejścia — plan wdrożenia (faza 2 planu testów)

## Overview

Faza 2 z `context/foundation/test-plan.md` §3 („Granice dostępu i wejścia”, ryzyka #6, #7). Dokładamy testy jednostkowe granic pól w schematach walidacji oraz pierwszą warstwę testów SQL (pgTAP, `supabase test db --local`), która sprawdza izolację danych biegaczy, uprawnienia, kaskadę usunięcia konta, strażnika katalogu i limity `check` bezpośrednio w bazie. Testy SQL działają w jobie `smoke` w CI. Kod aplikacji i migracje się nie zmieniają.

## Current State Analysis

- Dokładnie 2 tabele biegacza w `public`: `workouts`, `target_races` — obie z RLS, FK `user_id → auth.users on delete cascade`, granty tylko dla `authenticated` (`research.md` → „Ryzyko #6”).
- Smoke dowodzi RLS tylko dla operacji na treningu po `id`; odczyty list i biegu są maskowane jawnym filtrem `user_id` w serwisach (`src/lib/services/workouts.ts:77,94`, `src/lib/services/target-race.ts:37`). Kaskady, `anon`, zapisu do `target_races` i „nowej tabeli bez RLS” nic nie sprawdza.
- Schematy `createWorkoutSchema` (15 kodów pól) i `createTargetRaceSchema` (14 kodów pól) mają testy tylko dla `dateInFuture` i `raceDateInPast` (`src/lib/validation/error-codes.test.ts:21,62`).
- Odbijanie `?error=` / `?notice=` / `next` jest pokryte testami jednostkowymi i smoke — poza zakresem.
- pgTAP 1.3.3 dostępny w lokalnym Postgresie; katalogu `supabase/tests/` brak. Repo jest powiązane z produkcyjnym projektem Supabase (`supabase status` → `linked_project`).

## Desired End State

- `npm test` sprawdza każdy kod pola obu schematów po obu stronach limitu (asercje na kodach, nie tekstach).
- `npm run test:db` (`supabase test db --local`) uruchamia testy pgTAP: drugi biegacz nie widzi, nie zmienia i nie usuwa danych pierwszego w żadnej tabeli; nie zapisze wiersza z cudzym `user_id`; `anon` nie ma uprawnień; `delete_own_account()` usuwa wyłącznie dane wołającego w obu tabelach; każda tabela `public` ma RLS i kaskadowy FK; limity `check` odrzucają wartości poza zakresem.
- Job `smoke` w CI uruchamia testy SQL; ruleset wymaga `smoke`, więc blokują merge.
- `test-plan.md` §6.3 i §6.5 opisują wzorce.

### Key Discoveries:

- Kod błędu z wyniku schematu odczytuje `workoutErrorCode(result.error.issues)` / `targetRaceErrorCode(...)` — wzorzec w `src/lib/validation/error-codes.test.ts:14-23`; schematy przyjmują `today`, więc testy są deterministyczne (`TODAY = "2026-11-25"`).
- `supabase test db` ma flagi `--local` / `--linked` / `--db-url`; domyślny cel nie jest opisany w `--help` (CLI 2.122.1), a repo ma powiązany projekt produkcyjny — stąd zawsze jawne `--local`.
- `target_races` nie ma grantu ani polityki `delete` — próba usunięcia kończy się błędem uprawnień, nie „0 wierszy” (`supabase/migrations/20261124145154_create_target_races.sql`).
- `delete_own_account()` — `security definer`, `execute` tylko dla `authenticated` (`supabase/migrations/20261125130000_delete_own_account.sql`).

## What We're NOT Doing

- Zmian w migracjach, politykach, schematach walidacji ani kodzie aplikacji.
- Dodawania `check` dla dat w bazie (trening nie z przyszłości, bieg nie z przeszłości / ≤ 3 lata) — decyzja produktowa; brak udokumentowany w §6.
- Ponownego testowania `?error=` / `?notice=` / `next` (pokryte: `error-codes.test.ts`, `notices.test.ts`, `auth-errors.test.ts`, `routes.test.ts`, smoke).
- Testów HTTP izolacji (smoke już je ma; warstwa SQL je uzupełnia, nie zastępuje).
- Osobnego joba `db` w CI i zmian w rulesecie.
- Uruchamiania testów SQL z `--linked` lub `--db-url` wskazującym produkcję.

## Implementation Approach

Najtańsze najpierw: unit na czystych schematach (sekundy), potem pgTAP na lokalnej bazie (izolacja #6, potem limity #7), na końcu krok w CI i cookbook. Wyrocznie: PRD (Guardrails, Access Control, FR-012), reguły z `CLAUDE.md` (RLS per operacja, `on delete cascade`), udokumentowane limity produktu (dystans ≤ 1000 km, przewyższenie ≤ 30 000 m, czas < 100 h, nazwa ≤ 100 znaków, bieg ≤ 3 lata naprzód) wpisane w testach jako literały — nie importowane stałe z kodu pod testem.

## Critical Implementation Details

- **Cel bazy**: każde wywołanie `supabase test db` z `--local` — w `package.json` i w CI. Repo jest powiązane z produkcją; nigdy `--linked`.
- **Przełączanie tożsamości w pgTAP**: użytkownicy testowi wstawiani do `auth.users` jako właściciel (przed zmianą roli); potem `set local role authenticated` + `set local request.jwt.claims` z `sub` biegacza; powrót `reset role` przed asercjami wymagającymi pełnego wglądu. Każdy plik w jednej transakcji z `rollback` — bez trwałych danych.
- **Kolejność w CI**: krok testów SQL po „Start local Supabase”, przed buildem — nie zależy od preview.

## Phase 1: Granice pól (unit)

### Overview

Zamknąć lukę #7 w walidacji serwera: każdy kod pola schematu treningu i biegu po obu stronach limitu.

### Changes Required:

#### 1. Schemat treningu

**File**: `src/lib/validation/workout.test.ts` (nowy)

**Intent**: Dowieść, że serwer odrzuca wartości spoza zakresu właściwym kodem z listy dozwolonych i przyjmuje wartości na granicy. Regresja: poluzowany/zaostrzony limit albo zły kod (np. `distanceNotNumber` zamiast `distanceTooPrecise`) przechodzi bez śladu.

**Contract**: `it.each` po przypadkach `[pole, wartość, oczekiwany kod | null]`; pozostałe pola poprawne; asercja `workoutErrorCode(issues)` albo `success === true`. `TODAY = "2026-11-25"`. Przypadki (wyrocznia: limity produktu i PRD FR-003):

| Pole          | Odrzucone → kod                                                                                                                                                                                                                     | Przyjęte                        |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| data          | `""` → `dateRequired`; `2026-02-30`, `25.11.2026` → `dateInvalid`; `1999-12-31` → `dateTooEarly`; `2026-11-26` → `dateInFuture`                                                                                                     | `2000-01-01`, `2026-11-25`      |
| dystans       | `""` → `distanceRequired`; `abc` → `distanceNotNumber`; `10,123` → `distanceTooPrecise`; `0` → `distanceNotPositive`; `1000,01` → `distanceTooLarge`; `-5` → odrzucone (kod nieokreślony w PRD — asercja tylko `success === false`) | `0,01`, `10,12`, `1000`         |
| przewyższenie | `""` → `elevationRequired`; `12,5`, `-1` → `elevationNotInteger`; `30001` → `elevationTooLarge`                                                                                                                                     | `0`, `30000`                    |
| czas          | `abc`, `0:60` → `durationInvalid`; `0:00` → `durationNotPositive`; `100:00:00` → `durationTooLong`                                                                                                                                  | `""` (brak), `0:01`, `99:59:59` |

#### 2. Schemat biegu docelowego

**File**: `src/lib/validation/target-race.test.ts` (nowy)

**Intent**: Jak wyżej dla biegu. Regresja: np. bieg 3 lata + 1 dzień naprzód przyjęty albo nazwa 101 znaków zapisana.

**Contract**: Wzorzec jak w pkt 1, `targetRaceErrorCode(issues)`. Przypadki:

| Pole                   | Odrzucone → kod                                                                                                                  | Przyjęte                      |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- |
| nazwa                  | 101 znaków → `nameTooLong`; znak sterujący (np. `\u0000`) → `nameInvalidChars`                                                   | `""` (brak), 100 znaków       |
| data biegu             | `""` → `raceDateRequired`; `2026-02-30` → `raceDateInvalid`; `2026-11-24` → `raceDateInPast`; dziś + 1096 dni → `raceDateTooFar` | `2026-11-25`, dziś + 1095 dni |
| dystans, przewyższenie | jak w treningu (te same kody i limity)                                                                                           | jak w treningu                |

### Success Criteria:

#### Automated Verification:

- Testy jednostkowe przechodzą: `npm test`
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Testy łapią regresję limitu: po tymczasowej zmianie `MAX_DISTANCE_KM` na 1001 w `src/lib/validation/workout.ts` przypadek `1000,01` pada; zmiana wycofana

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 2.

---

## Phase 2: Izolacja w bazie (pgTAP)

### Overview

Pierwsza warstwa testów SQL: izolacja danych (#6) sprawdzana z pominięciem aplikacji.

### Changes Required:

#### 1. Testy izolacji, uprawnień, kaskady i katalogu

**File**: `supabase/tests/rls_isolation.test.sql` (nowy)

**Intent**: Dowieść granic dostępu tam, gdzie filtr aplikacji je maskuje, i zamienić regułę z `CLAUDE.md` („RLS na każdej nowej tabeli”, „`on delete cascade`”) w test. Regresja: usunięta/poluzowana polityka, nowy grant dla `anon`, brak kaskady, nowa tabela bez ochrony.

**Contract**: Jedna transakcja (`begin; select plan(N); … select * from finish(); rollback;`), `create extension if not exists pgtap`. Dwóch biegaczy A i B w `auth.users`; A ma trening i bieg, B ma trening. Asercje (wyrocznia: PRD Guardrails, Access Control, FR-012; migracje):

- jako B (`authenticated`, `sub` = B): `select` treningów i biegu A → 0 wierszy; `update` treningu i biegu A → 0 zmienionych; `delete` treningu A → 0 usuniętych; `delete` z `target_races` → błąd uprawnień (brak grantu); `insert` treningu z `user_id` = A → błąd RLS; upsert biegu z `user_id` = A → błąd.
- jako B: własne dane widoczne (kontrola, że test nie jest pusty z innego powodu).
- `anon`: brak `select/insert/update/delete` na obu tabelach (`has_table_privilege`) i brak `execute` na `delete_own_account()`.
- kaskada: jako A `select public.delete_own_account()`; potem (jako właściciel) 0 wierszy A w obu tabelach, wiersze B nietknięte.
- strażnik katalogu: każda tabela zwykła w schemacie `public` ma `relrowsecurity = true` i FK `user_id → auth.users` z `on delete cascade` (zapytanie do `pg_class` / `pg_constraint`, bez wymieniania nazw tabel).

#### 2. Polecenie npm

**File**: `package.json`

**Intent**: Lokalne uruchomienie testów SQL na lokalnej bazie.

**Contract**: `"test:db": "supabase test db --local"`; poza `build:gated` (wymaga Dockera).

### Success Criteria:

#### Automated Verification:

- Testy SQL przechodzą lokalnie: `npm run test:db`
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Strażnik katalogu łapie regresję: po utworzeniu w lokalnej bazie tabeli `public.tmp_no_rls (id int)` test pada; tabela usunięta
- Test RLS łapie regresję: po `drop policy "target_races_select_own_authenticated"` w lokalnej bazie test pada; polityka odtworzona (`npx supabase db reset` albo ponowne utworzenie)

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 3.

**Korekta weryfikacji 2.4 (po implementacji, impl-review F2)**: usunięcie polityki select nie jest wyciekiem — bez polityki RLS odmawia wszystkiego, więc test słusznie przechodzi. Krok 2.4 zweryfikowano mutacjami poszerzającymi dostęp (lokalna baza, każda przywrócona): `using (true)` na select `target_races` → pada „B: select nie zwraca biegu A”; otwarte select/update/delete `workouts` → padają asercje widoczności, update i delete; `grant select … to anon` → padają asercje `anon`. Szczegóły: commit 143d527, `test-plan.md` §6.6. Tytuł wiersza 2.4 w Progress pozostaje bez zmian (konwencja Progress).

---

## Phase 3: Limity bazy (pgTAP)

### Overview

Zgodność zod ↔ baza dla limitów liczbowych i długości nazwy (#7, obejście walidacji przez bezpośredni PostgREST).

### Changes Required:

#### 1. Testy ograniczeń `check`

**File**: `supabase/tests/check_constraints.test.sql` (nowy)

**Intent**: Dowieść, że baza sama odrzuca wartości spoza zakresu, gdy ktoś pominie walidację aplikacji. Regresja: migracja poluzowująca lub usuwająca `check`.

**Contract**: Transakcja z `rollback`, wstawienia jako właściciel dla biegacza testowego; `throws_ok(…, '23514')` dla wartości poza zakresem, `lives_ok` na granicy. Przypadki (wyrocznia: te same limity produktu co w fazie 1):

- trening: dystans `0` i `1000.01` → błąd, `0.01` i `1000` → OK; przewyższenie `-1` i `30001` → błąd, `0` i `30000` → OK; czas `0` i `360000` → błąd, `359999` → OK; data `1999-12-31` → błąd.
- bieg: nazwa pusta i 101 znaków → błąd, 100 znaków → OK; dystans i przewyższenie jak w treningu.
- Komentarz w pliku: brak `check` dla „trening nie z przyszłości” i „bieg nie z przeszłości / ≤ 3 lata” jest świadomy (dotyczy tylko własnych danych; reguła pomija przyszłe treningi) — patrz `research.md`.

### Success Criteria:

#### Automated Verification:

- Testy SQL przechodzą lokalnie: `npm run test:db`

#### Manual Verification:

- Test łapie regresję: po `alter table public.workouts drop constraint workouts_distance_km_check` w lokalnej bazie test pada; ograniczenie odtworzone

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 4.

---

## Phase 4: CI

### Overview

Testy SQL w jobie `smoke` przy każdym PR i pushu na `main`.

### Changes Required:

#### 1. Krok w workflow

**File**: `.github/workflows/ci.yml`

**Intent**: Czerwone testy SQL blokują merge (ruleset wymaga `smoke`).

**Contract**: W jobie `smoke`, po kroku „Start local Supabase”, nowy krok `supabase test db --local` (binarka z `supabase/setup-cli`, wersja 2.122.1).

### Success Criteria:

#### Automated Verification:

- Job `smoke` w PR jest zielony
- Job `ci` w PR jest zielony

#### Manual Verification:

- W logu joba `smoke` krok testów SQL pokazuje wszystkie asercje pgTAP jako `ok`

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 5.

---

## Phase 5: Cookbook

### Overview

Uzupełnić §6 `context/foundation/test-plan.md` o wzorce tej fazy.

### Changes Required:

#### 1. Sekcje §6.3, §6.5, §6.6

**File**: `context/foundation/test-plan.md`

**Intent**: Następny autor nowej tabeli lub trasy wie, jakie testy dopisać.

**Contract**: §6.3 — nowa tabela biegacza: strażnik katalogu wymusza RLS i kaskadowy FK, dopisać przypadki izolacji w `supabase/tests/rls_isolation.test.sql`; nowe pole/trasa: przypadki granic w `src/lib/validation/*.test.ts` (asercje na kodach). §6.5 — testy zapisujące tylko lokalnie: `supabase test db --local` (nigdy `--linked`), transakcja z `rollback`; scenariusz HTTP z bezpiecznikiem (faza 1). §6.6 — notatka: filtr `user_id` w serwisach maskuje RLS w testach HTTP; brak `check` dla dat w bazie jest świadomy. Bez bloków kodu.

### Success Criteria:

#### Automated Verification:

- Format dokumentu poprawny: `npx prettier --check context/foundation/test-plan.md`

#### Manual Verification:

- §6.3 i §6.5 bez „TBD”, opisy wskazują istniejące pliki

---

## Testing Strategy

### Unit Tests:

- Każdy kod pola schematu treningu i biegu po obu stronach limitu (fazy 1)

### Integration Tests:

- pgTAP: izolacja A/B dla select/update/delete/insert/upsert, `anon`, kaskada `delete_own_account()`, strażnik katalogu (faza 2)
- pgTAP: limity `check` (faza 3)

### Manual Testing Steps:

1. Próby mutacji: limit w schemacie, tabela bez RLS, usunięta polityka, usunięty `check` — każda czerwona, każda wycofana
2. Log joba `smoke` w PR

## Performance Considerations

Testy SQL to kilkadziesiąt asercji w transakcjach — sekundy w CI, bez buildu.

## Migration Notes

Nie dotyczy (bez zmian schematu). Próby mutacji robione wyłącznie na lokalnej bazie; po nich `npx supabase db reset` przywraca stan z migracji.

## References

- Research: `context/changes/testing-access-and-input-bounds/research.md`
- Plan testów: `context/foundation/test-plan.md` §2 (ryzyka #6, #7), §3 faza 2
- Migracje: `supabase/migrations/`
- Wzorzec kodów błędów w testach: `src/lib/validation/error-codes.test.ts`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Granice pól (unit)

#### Automated

- [x] 1.1 Testy jednostkowe przechodzą: `npm test` — 3d3158a
- [x] 1.2 Lint przechodzi: `npm run lint` — 3d3158a

#### Manual

- [x] 1.3 Testy łapią regresję limitu (`MAX_DISTANCE_KM` 1001 → przypadek `1000,01` pada); zmiana wycofana — 3d3158a

### Phase 2: Izolacja w bazie (pgTAP)

#### Automated

- [x] 2.1 Testy SQL przechodzą lokalnie: `npm run test:db` — 143d527
- [x] 2.2 Lint przechodzi: `npm run lint` — 143d527

#### Manual

- [x] 2.3 Strażnik katalogu łapie tabelę bez RLS (`public.tmp_no_rls`); tabela usunięta — 143d527
- [x] 2.4 Test RLS łapie usuniętą politykę select `target_races`; polityka odtworzona — 143d527

### Phase 3: Limity bazy (pgTAP)

#### Automated

- [x] 3.1 Testy SQL przechodzą lokalnie: `npm run test:db` — 45ccc19

#### Manual

- [x] 3.2 Test łapie usunięty `workouts_distance_km_check`; ograniczenie odtworzone — 45ccc19

### Phase 4: CI

#### Automated

- [x] 4.1 Job `smoke` w PR jest zielony — 1be2f4c
- [x] 4.2 Job `ci` w PR jest zielony — 1be2f4c

#### Manual

- [x] 4.3 W logu joba `smoke` krok testów SQL pokazuje wszystkie asercje jako `ok` — 1be2f4c

### Phase 5: Cookbook

#### Automated

- [x] 5.1 Format dokumentu poprawny: `npx prettier --check context/foundation/test-plan.md` — 728235a

#### Manual

- [x] 5.2 §6.3 i §6.5 bez „TBD”, opisy wskazują istniejące pliki — 728235a
