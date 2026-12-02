# Testy oceny gotowości od danych do wyniku — Plan Brief

> Full plan: `context/changes/testing-readiness-data-to-score/plan.md`
> Research: `context/changes/testing-readiness-data-to-score/research.md`

## What & Why

Faza 1 planu testów (`context/foundation/test-plan.md`, ryzyka #1–#3). Największa obawa: ocena gotowości pokaże biegaczowi zły wynik. Reguła ma testy jednostkowe, ale nikt nie sprawdza, czy dane zapisane przez aplikację dają na stronie właściwy wynik i czy lista treningów oznacza te same treningi, które liczy ocena.

## Starting Point

Strona `/target-race` podaje regule wprost wszystkie treningi z bazy i „dziś” Warsaw; lista i ocena dzielą funkcję okna. `src/lib/readiness.test.ts` (24 przypadki) pokrywa większość granic z PRD. Smoke sprawdza ocenę tylko przy jednym treningu („Za mało danych”) i listę tylko z jednym treningiem.

## Desired End State

`npm test` pilnuje granic kategorii (w tym decyzji F1 o zaokrągleniu), niecałkowitych tygodni do startu i progu regularności. `npm run scenario` na zbudowanej aplikacji z lokalnym Supabase dowodzi: przykład referencyjny PRD zapisany przez API daje na stronie 85 „Gotowy”, trening sprzed okna i drugi biegacz nic nie zmieniają, a wszystkie strony listy dają komplet treningów z poprawnymi oznaczeniami. Scenariusz działa w jobie `smoke`, więc blokuje merge.

## Key Decisions Made

| Decyzja                     | Wybór                                                               | Dlaczego                                                                                             | Źródło   |
| --------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | -------- |
| Warstwa dla #1 i #2         | Scenariusz HTTP na preview + lokalny Supabase                       | Infrastruktura już jest w CI; Vitest z Supabase wymagałby nowej konfiguracji bez dodatkowego sygnału | Research |
| Miejsce scenariusza         | Osobny `scripts/readiness-scenario.mjs`                             | Nie wydłuża `smoke.mjs` (najczęściej zmieniany plik); osobny wynik                                   | Plan     |
| Bezpiecznik                 | Odmowa poza localhost przed pierwszym żądaniem                      | Incydent ze smoke na produkcji nie może się powtórzyć                                                | Plan     |
| Wyrocznia #1                | Przykład referencyjny PRD przesunięty względem „dziś” (85 „Gotowy”) | Niezależna od kodu i od dnia uruchomienia                                                            | Research |
| Granica 79/80 przy 28,58 km | Test utrwala F1: 80 „Gotowy” (bez F1 byłoby 79)                     | Decyzja zatwierdzona w impl-review; zmiana musi być świadoma                                         | Plan     |
| „Trening z jutra”           | Poza scenariuszem                                                   | Nieosiągalny przez aplikację, pokryty jednostkowo                                                    | Research |
| Zmiany w kodzie aplikacji   | Brak                                                                | Faza dotyczy tylko testów                                                                            | Plan     |

## Scope

**In scope:** nowe przypadki w `src/lib/readiness.test.ts`; `scripts/readiness-scenario.mjs` + `npm run scenario`; krok w jobie `smoke`; §6 w `test-plan.md`.

**Out of scope:** zmiany reguły i zaokrąglania; bezpiecznik dla `smoke.mjs` i hooki (faza 4); Playwright (faza 3); testy RLS innych tabel (faza 2); refaktor `smoke.mjs`; korekty §2 planu testów.

## Architecture / Approach

Unit (czysta reguła, wyrocznia z ręcznych wyliczeń PRD + F1) → scenariusz HTTP (dwa cookie jary, zapis przez `/api/workouts` i `/api/target-race`, asercje na HTML `/target-race` i wszystkich stron `/workouts`) → krok w CI na tym samym preview co smoke → cookbook.

## Phases at a Glance

| Faza                     | Co dostarcza                                                             | Główne ryzyko                                                              |
| ------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------- |
| 1. Granice reguły (unit) | 49/50, 79/80 (F1), 83 dni, regularność 9/12 i 8/12                       | Wyrocznia skopiowana z kodu zamiast z PRD                                  |
| 2. Scenariusz HTTP       | 85 „Gotowy” z bazy, komplet stron, oznaczenia, izolacja A/B, bezpiecznik | Lokalne uruchomienie trafi w produkcyjny Supabase (procedura z lessons.md) |
| 3. CI                    | Scenariusz w jobie `smoke`                                               | Preview zamknięty między krokami workflow                                  |
| 4. Cookbook              | §6.1, §6.2, §6.6 w `test-plan.md`                                        | —                                                                          |

**Prerequisites:** Docker + `npx supabase start` lokalnie; `main` z PR #32.
**Estimated effort:** ~2 sesje (faza 2 najdłuższa).

## Open Risks & Assumptions

- Uruchomienie na przełomie doby Warsaw między zapisem a odczytem może dać fałszywy wynik — akceptowane.
- Zakładamy, że proces preview z `&` jest dostępny dla scenariusza w tym samym kroku CI.

## Success Criteria (Summary)

- Zmiana zaokrąglania, okna, daty „dziś” na stronie oceny albo offsetu stronicowania czerwieni testy (sprawdzone próbami mutacji).
- Scenariusz nie da się uruchomić przeciw produkcji.
- Kolejny autor testów znajduje wzorce w §6 planu testów.
