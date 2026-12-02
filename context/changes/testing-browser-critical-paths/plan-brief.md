# Testy e2e krytycznych ścieżek w przeglądarce — Plan Brief

> Full plan: `context/changes/testing-browser-critical-paths/plan.md`
> Research: `context/changes/testing-browser-critical-paths/research.md`

## What & Why

Faza 3 planu testów (`context/foundation/test-plan.md`, ryzyka #4 i #1). Formularze logowania, rejestracji i treningu to wyspy React wysyłające natywny POST — żaden obecny test nie wykonuje ich w przeglądarce. Zmiana nazwy pola, zepsuta hydratacja albo zły `action` przejdą przez unit, SQL, smoke i scenariusz HTTP i trafią na produkcję.

## Starting Point

Smoke i scenariusz HTTP wysyłają dane prosto do API. Scenariusz fazy 1 dowodzi wyniku oceny z danych w bazie (85 „Gotowy”). Playwrighta w repo nie ma. Kod auth zmienia się najczęściej (29 commitów/30 dni).

## Desired End State

`npm run test:e2e` na zbudowanej aplikacji z lokalnym Supabase: konto zakładane i logowane przez formularze, alert złego hasła, walidacja pustych pól w przeglądarce, jeden trening dodany przez formularz zmienia ocenę z „Za mało danych” na 46 „Niegotowy”. Bezpiecznik nie pozwala uruchomić e2e na produkcji. Job `smoke` uruchamia e2e i blokuje merge.

## Key Decisions Made

| Decyzja               | Wybór                                                         | Dlaczego                                                                | Źródło   |
| --------------------- | ------------------------------------------------------------- | ----------------------------------------------------------------------- | -------- |
| Narzędzie i przebieg  | Playwright; `/10x-e2e-setup` raz, potem `/10x-e2e` per ryzyko | Zasady M3L4 w CLAUDE.md                                                 | Research |
| Szczęśliwa ścieżka #4 | Projekt `setup`: rejestracja + logowanie przez formularze     | Jeden przebieg pokrywa oba formularze i daje `storageState`             | Plan     |
| Zakres #4             | Złe hasło + puste pola (hydratacja)                           | Kontrakt formularz↔trasa i JS wyspy przy minimum testów; reszta pokryta | Plan     |
| Wyrocznia #1          | „Za mało danych” → 46 „Niegotowy” (PRD + F1, ręcznie)         | Jeden zapis przez formularz, oczywista zmiana widoku                    | Plan     |
| Dane w #1             | Stan przez API, akcja przez UI, własne konto                  | Bez dublowania scenariusza; niezależność testów                         | Research |
| Miejsce w CI          | Krok w jobie `smoke`                                          | Supabase i build już są; ruleset już wymaga `smoke`                     | Plan     |
| Bezpiecznik           | Config odmawia przy nielokalnym celu lub `.dev.vars`          | E2E zapisują dane; incydent ze smoke                                    | Research |

## Scope

**In scope:** `@playwright/test`, `playwright.config.ts`, `e2e/` (setup, seed, `signin.spec.ts`, `readiness.spec.ts`), `npm run test:e2e`, `context/foundation/test-stack.md`, kroki w jobie `smoke`, §6.4/§6.6 `test-plan.md`.

**Out of scope:** zmiany aplikacji; e2e dla `next`, wylogowania, kodów `?error=`, walidacji serwera; powtórka scenariusza 85; testy wizualne/Vision; osobny job CI; bezpiecznik smoke i hooki (faza 4).

## Architecture / Approach

Playwright z `webServer` (build + preview na wolnym porcie, nie 4321) → projekt `setup` (formularze → `storageState`) → testy: niezalogowany (`signin.spec.ts`), z własnym kontem i seedem przez `request` z `Origin` (`readiness.spec.ts`). Locatory `getByRole`/`getByLabel` (`exact` dla „Hasło”), bez `waitForTimeout`.

## Phases at a Glance

| Faza                    | Co dostarcza                                                                          | Główne ryzyko                                    |
| ----------------------- | ------------------------------------------------------------------------------------- | ------------------------------------------------ |
| 1. Setup e2e            | Playwright, config z bezpiecznikiem, setup przez formularze, seed test, test-stack.md | `.dev.vars` na produkcję przy buildzie           |
| 2. #4 błędy logowania   | Złe hasło, puste pola                                                                 | Niejednoznaczny `getByLabel("Hasło")`            |
| 3. #1 formularz → ocena | „Za mało danych” → 46 „Niegotowy”                                                     | Daty przy zmianie czasu; brak `Origin` w seedzie |
| 4. CI                   | Chromium + e2e w jobie `smoke`                                                        | Kolizja portu z preview smoke (4321)             |
| 5. Cookbook             | §6.4, §6.6                                                                            | —                                                |

**Prerequisites:** Docker + `npx supabase start`; `.dev.vars` podmieniany wg lessons.md; skille M3L4 na `main` (PR #38).
**Estimated effort:** ~2–3 sesje (setup najdłuższy).

## Open Risks & Assumptions

- Workerd preview w `webServer` Playwrighta działa jak przy smoke — weryfikowane w fazie 1.
- Instalacja Chromium w CI wydłuża job `smoke` o ok. minutę.

## Success Criteria (Summary)

- Zmiana nazwy pola formularza, brak hydratacji wyspy albo zły formularz treningu czerwienią e2e (próby mutacji).
- E2E nie mogą trafić w produkcyjną bazę.
- Kolejne ryzyka przeglądarkowe dodaje się przez `/10x-e2e` z wzorcem w §6.4.
