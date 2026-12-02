# Bezpieczniki testów zapisujących i bramki jakości — Plan Brief

> Full plan: `context/changes/testing-guards-and-gates/plan.md`
> Research: `context/changes/testing-guards-and-gates/research.md`

## What & Why

Faza 4 planu testów: ryzyko #5 (test zapisujący trafia w produkcyjny Supabase — już się zdarzyło przy pełnym smoke: śmieciowe konta i zużyty limit maili) i przekrojowe bramki jakości. Bezpieczeństwo nie może zależeć od tego, czy człowiek albo agent pamięta o `SMOKE_MODE=readonly`.

## Starting Point

`scripts/smoke.mjs` domyślnie celuje w `localhost:4321` (serwer dev człowieka z produkcyjnym Supabase) w pełnym trybie i niczego nie sprawdza. Scenariusz i Playwright mają bezpieczniki, ale w dwóch różnych kopiach i bez `dist/server/.dev.vars`. Hooków agenta nie ma; §5 i `lessons.md` opisują bramki niezgodnie z repo.

## Desired End State

Każdy test zapisujący (smoke `full`, scenariusz, e2e) odmawia kodem 2 przed pierwszym żądaniem, gdy nie da się dowieść, że cel i Supabase są lokalne — według jednej, przetestowanej reguły. Readonly smoke na produkcji działa jak dziś. CI na każdym PR dowodzi odmowy na nierozwiązywalnym `smoke.invalid`. Agent dostaje lint po edycji i typy/testy na koniec tury; §5 i `lessons.md` mówią prawdę.

## Key Decisions Made

| Decision                    | Choice                                                                                                                                                          | Why (1 sentence)                                                                          | Source          |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | --------------- |
| Kształt bezpiecznika smoke  | `BASE_URL` wymagany; `full` tylko przy lokalnym celu i lokalnym `.dev.vars` (repo + `dist/server`, jeden wpis); readonly wszędzie; domyślny tryb zostaje `full` | Odmowa niezależna od pamięci, bez ryzyka cichego osłabienia CI                            | Plan            |
| Kod bezpiecznika            | Wspólna czysta funkcja `src/lib/local-target.ts` + Vitest; używana przez smoke, scenariusz, Playwright                                                          | Dwie kopie już się rozjechały; Node 26 importuje `.ts` natywnie (sprawdzone)              | Research + Plan |
| Test bezpiecznika w CI      | Negatywny krok na `https://smoke.invalid`, oczekiwany kod 2                                                                                                     | Porażka bezpiecznika nie zapisze nigdzie danych (w przeciwieństwie do testu na produkcji) | Plan            |
| Hooki agenta                | Po edycji: eslint edytowanego pliku (+ UI literals); koniec tury: `astro check` + vitest, max 1 ponowienie                                                      | Typy agent dziś widzi dopiero w CI; pełny build na koniec tury za wolny                   | Plan            |
| Nieaktualny wpis lessons.md | Poprawka w miejscu                                                                                                                                              | Jedna prawdziwa reguła zamiast dwóch sprzecznych                                          | Plan            |

## Scope

**In scope:** reguła `local-target` + testy; bezpiecznik w smoke; przepięcie scenariusza i Playwrighta; negatywny krok CI; §5, §6.5, §6.6 i `lessons.md`; hooki Claude Code przez `/10x-configure-hook`.

**Out of scope:** zmiana domyślnego `SMOKE_MODE`; ochrona ręcznego `supabase test db` bez `--local`; Docker-owe testy w `build:gated`; git pre-push; zmiany rulesetu/Workers Builds; testy na adresie produkcji.

## Architecture / Approach

Czysta funkcja `checkWriteTarget({ baseUrl, devVarsFiles })` → `{ ok } | { ok: false, reasons }`; wywołujący czytają pliki (smoke/scenariusz: repo + `dist/server`; Playwright: repo) i kończą kodem 2 / `throw` przed żądaniami. Dokumentacja bramek poprawiona przed hookami, bo `/10x-configure-hook` czyta §5.

## Phases at a Glance

| Phase                                  | What it delivers                                           | Key risk                                                                          |
| -------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1. Reguła „cel lokalny” + unit         | `src/lib/local-target.ts` z testami wszystkich gałęzi      | Import `.ts` odrzucony przez lint/CI → fallback `scripts/lib/*.mjs`               |
| 2. Bezpiecznik smoke + przepięcie + CI | Odmowa przed żądaniami w 3 miejscach, krok `smoke.invalid` | Zaostrzenie scenariusza zablokuje prawowity przebieg (sprawdzane lokalnie i w CI) |
| 3. §5 i lessons.md                     | Opis bramek = stan repo                                    | Brak — dokumentacja                                                               |
| 4. Hooki agenta                        | Lint po edycji, typy/testy na koniec tury, udowodnione     | Sygnał hooka idzie złym kanałem i agent go nie widzi                              |

**Prerequisites:** lokalny Supabase (Docker) do kroku 2.5; skill `/10x-configure-hook` (jest). **Estimated effort:** ~1 sesja na fazy 1–2, krótkie fazy 3–4.
