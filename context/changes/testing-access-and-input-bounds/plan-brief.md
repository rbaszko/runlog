# Testy izolacji danych i walidacji wejścia — Plan Brief

> Full plan: `context/changes/testing-access-and-input-bounds/plan.md`
> Research: `context/changes/testing-access-and-input-bounds/research.md`

## What & Why

Faza 2 planu testów (`context/foundation/test-plan.md`, ryzyka #6 i #7). Dane biegacza muszą być widoczne wyłącznie dla niego (PRD Guardrails), a serwer musi odrzucać złe dane. Dziś izolację w bazie maskuje filtr aplikacji, kaskady usunięcia konta nic nie sprawdza, a granice pól walidacji są prawie nietestowane.

## Starting Point

2 tabele biegacza (`workouts`, `target_races`) z RLS i kaskadą; smoke dowodzi RLS tylko dla operacji na treningu po `id`. Schematy walidacji mają 15 i 14 kodów pól, testy sprawdzają 2. Odbijanie `?error=` / `?notice=` / `next` jest już dobrze pokryte. pgTAP jest dostępny lokalnie; testów SQL jeszcze nie ma.

## Desired End State

`npm test` sprawdza każdy kod pola po obu stronach limitu. `npm run test:db` (pgTAP, `--local`) dowodzi w samej bazie: drugi biegacz nie widzi, nie zmienia, nie usuwa i nie podszywa się pod dane pierwszego; `anon` nie ma uprawnień; usunięcie konta czyści tylko dane wołającego; nowa tabela bez RLS lub kaskady czerwieni testy; limity `check` trzymają zakres. Job `smoke` uruchamia testy SQL, więc blokują merge.

## Key Decisions Made

| Decyzja                         | Wybór                                 | Dlaczego                                                            | Źródło   |
| ------------------------------- | ------------------------------------- | ------------------------------------------------------------------- | -------- |
| Warstwa dla #6                  | pgTAP w lokalnej bazie                | Filtr `user_id` w serwisach maskuje RLS w testach HTTP              | Research |
| Warstwa dla #7 (granice)        | Unit na schematach, asercje na kodach | Czyste moduły, deterministyczne `today`; trasy tylko przekazują kod | Research |
| `?error=` / `?notice=` / `next` | Bez nowych testów                     | Już pokryte unit + smoke                                            | Research |
| Miejsce testów SQL w CI         | Krok w jobie `smoke`                  | Supabase już działa; ruleset już wymaga `smoke`                     | Plan     |
| Limity `check` w bazie          | Testowane (liczby + nazwa)            | Pilnuje zgodności zod ↔ baza przy obejściu przez API                | Plan     |
| Daty bez `check` w bazie        | Udokumentowane, nie testowane         | Dotyczy tylko własnych danych; zmiana schematu poza zakresem        | Research |
| Cel `supabase test db`          | Zawsze `--local`                      | Repo powiązane z produkcją; domyślny cel nieopisany                 | Plan     |

## Scope

**In scope:** `src/lib/validation/workout.test.ts`, `target-race.test.ts`; `supabase/tests/rls_isolation.test.sql`, `check_constraints.test.sql`; `npm run test:db`; krok w jobie `smoke`; §6.3, §6.5, §6.6 `test-plan.md`.

**Out of scope:** zmiany migracji, polityk, schematów i kodu aplikacji; `check` dla dat; nowe testy parametrów adresu; testy HTTP izolacji; osobny job CI; `--linked`.

## Architecture / Approach

Unit (schematy, literały limitów produktu jako wyrocznia) → pgTAP izolacja (dwóch biegaczy w `auth.users`, przełączanie roli `authenticated` i `request.jwt.claims`, transakcja z `rollback`) → pgTAP limity → krok `supabase test db --local` w CI → cookbook.

## Phases at a Glance

| Faza                  | Co dostarcza                                | Główne ryzyko                                                                        |
| --------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1. Granice pól (unit) | ~45 przypadków brzegowych z kodami          | Wyrocznia skopiowana z kodu (import stałych)                                         |
| 2. Izolacja w bazie   | RLS A/B, `anon`, kaskada, strażnik katalogu | Źle ustawiona tożsamość w teście → fałszywie zielone (kontrola: B widzi własne dane) |
| 3. Limity bazy        | Granice `check`                             | —                                                                                    |
| 4. CI                 | Testy SQL w jobie `smoke`                   | Uruchomienie bez `--local`                                                           |
| 5. Cookbook           | §6.3, §6.5, §6.6                            | —                                                                                    |

**Prerequisites:** Docker + `npx supabase start` lokalnie (działa); `main` z PR #35.
**Estimated effort:** ~2 sesje (faza 2 najdłuższa).

## Open Risks & Assumptions

- Zakładamy, że `supabase test db --local` w CLI 2.122.1 uruchamia pliki `supabase/tests/*.sql` z pgTAP bez dodatkowej konfiguracji — weryfikowane w fazie 2.
- Minimalne wstawienie do `auth.users` (id, e-mail) może wymagać dodatkowych kolumn — szczegół implementacji fazy 2.

## Success Criteria (Summary)

- Usunięta polityka, tabela bez RLS, poluzowany `check` albo limit w schemacie czerwienią testy (próby mutacji).
- Testy SQL nie mogą trafić w produkcyjną bazę.
- Autor nowej tabeli lub pola znajduje wzorzec w §6 planu testów.
