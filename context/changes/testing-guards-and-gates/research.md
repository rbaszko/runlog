---
date: 2026-12-02T20:23:06Z
researcher: radoslaw.baszko (z agentem Claude Code)
git_commit: 6bab68d
branch: testing-guards-and-gates
repository: rbaszko/runlog
topic: "Faza 4 planu testów: bezpieczniki testów zapisujących i bramki jakości (ryzyko #5 + przekrojowe)"
tags: [research, testing, guards, quality-gates, hooks, ci, test-plan]
status: complete
last_updated: 2026-12-02
last_updated_by: radoslaw.baszko (z agentem Claude Code)
---

# Research: Faza 4 planu testów — bezpieczniki i bramki

**Date**: 2026-12-02T20:23:06Z
**Researcher**: radoslaw.baszko (z agentem Claude Code)
**Git Commit**: 6bab68d (branch `testing-guards-and-gates`, niezacommitowane zmiany tylko w `context/`)
**Repository**: rbaszko/runlog

## Research Question

Ugruntować ryzyko #5 z `context/foundation/test-plan.md` §2 (test zapisujący dane trafia w produkcyjny Supabase) oraz przekrojowe bramki jakości z §5: gdzie realnie może dojść do zapisu na produkcji, które bramki są faktycznie wpięte i gdzie, jakie hooki agenta istnieją, czego potrzebuje `/10x-configure-hook`, która dokumentacja jest nieaktualna.

## Summary

1. **#5 jest otwarte w jednym miejscu: `scripts/smoke.mjs`.** Domyślne wartości to `BASE_URL = "http://localhost:4321"` i `SMOKE_MODE = "full"` (`scripts/smoke.mjs:5-6`). Samo `npm run smoke` bez zmiennych uderza więc w port lokalnego `npm run dev`, którego `.dev.vars` zwykle wskazuje produkcyjny Supabase (lessons.md, „Local full smoke…”), i wykonuje kroki zapisujące (`writeSteps`, `:124-381`: rejestracja 2 kont, treningi, bieg, usunięcie konta). Druga ścieżka: `BASE_URL=https://runlog.rbaszko.workers.dev npm run smoke` bez `SMOKE_MODE` → pełny tryb na produkcji. Brak jakiegokolwiek bezpiecznika (`:5-10` sprawdzają tylko poprawność wartości `SMOKE_MODE`). To dokładnie incydent z wywiadu Q2.
2. **Pozostałe testy zapisujące mają bezpieczniki** (fazy 1–3): `scripts/readiness-scenario.mjs` (wymagany jawny lokalny `BASE_URL`, lokalny `SUPABASE_URL` w `.dev.vars`, przerwanie po błędzie auth), `playwright.config.ts` (lokalny `SUPABASE_URL`, odmowa przy wielu wpisach, `reuseExistingServer: false`), `npm run test:db` (`supabase test db --local`; ręczne `npx supabase test db` bez flagi nie jest chronione — domyślny cel CLI nieopisany w `--help`, a repo jest powiązane z produkcją). Logika bezpiecznika jest zduplikowana w dwóch miejscach.
3. **Bramki faktycznie wpięte** (stan na `6bab68d`):

| Bramka                           | Gdzie                                                                                                                                             | Co uruchamia                                                                                                                                                   | Wymuszona?                                             |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| pre-commit (husky + lint-staged) | lokalnie przy `git commit`                                                                                                                        | `eslint --fix` + `check-ui-literals` na staged `*.{ts,tsx,astro}`, `prettier --write` na `*.{json,css,md}` (`package.json` `lint-staged`, `.husky/pre-commit`) | tak (lokalnie; omijalne `--no-verify`)                 |
| hooki agenta                     | Claude Code (`.claude/settings.json`)                                                                                                             | **brak** — plik ma tylko `permissions` (allow/ask/deny)                                                                                                        | —                                                      |
| `build:gated`                    | Workers Builds przed deployem (wg `context/changes/deployment/deployment-plan.md:123`; stanu dashboardu nie da się zweryfikować z repo) + ręcznie | `lint`, `lint:ui`, `test`, `astro check`, `build`                                                                                                              | tak, dla deployu                                       |
| CI `ci`                          | GitHub Actions na PR i push `main`                                                                                                                | `lint`, `lint:ui`, `test`, `astro check`, `build` (`.github/workflows/ci.yml:18-24`)                                                                           | tak (ruleset)                                          |
| CI `smoke`                       | GitHub Actions na PR i push `main`                                                                                                                | pgTAP `--local`, build, smoke pełny + scenariusz (lokalny Supabase), `astro preview stop`, e2e (`ci.yml:42-81`)                                                | tak (ruleset)                                          |
| ruleset `main`                   | GitHub                                                                                                                                            | PR wymagany, checki `ci` + `smoke`, bez force-push/usuwania                                                                                                    | tak (bypass list nieweryfikowalna z API bez logowania) |
| readonly smoke na produkcji      | ręcznie po deployu                                                                                                                                | `SMOKE_MODE=readonly npm run smoke`                                                                                                                            | nie                                                    |

4. **Nieaktualna dokumentacja:**
   - `lessons.md` „Workers Builds deploys every push to main; `build:gated` is the only gate” — **częściowo nieaktualne**: „prywatne repo, GitHub nie wymusza ochrony gałęzi” jest fałszywe (repo publiczne, ruleset wymaga `ci` + `smoke`, potwierdzone w tej sesji). Nadal prawdziwe: Workers Builds deployuje każdy push na `main` i sam nie czeka na Actions; deploy chroni `build:gated`. Reguła „nowe kontrole do `build:gated`” ma granicę: testy wymagające Dockera (pgTAP, e2e, smoke) nie mogą tam trafić — chroni je ruleset.
   - `test-plan.md` §5: „lint + typecheck — local (pre-commit)” — **nieprecyzyjne**: pre-commit nie uruchamia `astro check` (typecheck tylko w CI i `build:gated`); „integration … required after Phase 1”, „e2e … required after Phase 3” — dziś **wpięte** (job `smoke`); „bezpiecznik … local + CI” — **częściowo** (brak dla smoke); brak wiersza dla pgTAP i hooków agenta.
5. **Hooki agenta: brak.** `/10x-configure-hook` czyta bramki z §5, wykrywa harness (Claude Code → `.claude/settings.json`, plik śledzony w git, więc hooki będą współdzielone), audytuje istniejące hooki i dowodzi skryptów na celowo zepsutym pliku (`.claude/skills/10x-configure-hook/references/anthropic.md`). Kandydaci z obecnych bramek: lint edytowanego pliku (per edit, szybki), `lint:ui` dla widoków, `astro check`/testy na koniec tury (wolniejsze). Uwaga: `deny: Bash(rm -rf *)` w tym samym pliku (stąd odmowa `rm -rf test-results` w fazie 3).

## Detailed Findings

### Ryzyko #5 — `scripts/smoke.mjs`

- `:2-3` komentarz: „Run against a live server: BASE_URL=http://localhost:4321 … SMOKE_MODE=readonly … use it against production” — bezpieczeństwo opiera się na pamięci człowieka.
- `:5` `BASE_URL` domyślnie `http://localhost:4321` — port `npm run dev` (lessons.md); `:6` `SMOKE_MODE` domyślnie `"full"`.
- `:7-10` walidacja tylko wartości trybu.
- `:383` `steps = SMOKE_MODE === "readonly" ? readonlySteps : [...readonlySteps, ...writeSteps]`.
- Wywołania w repo: CI `BASE_URL=http://localhost:4321 npm run smoke` po zbudowaniu z lokalnym `.dev.vars` (`ci.yml:56-63`) — pełny tryb, lokalny Supabase; ręcznie na produkcji `SMOKE_MODE=readonly` (lessons.md, sesje faz 1–3).
- **Wzorzec do powtórzenia** (już zweryfikowany próbami mutacji w fazach 1 i 3): `scripts/readiness-scenario.mjs` (bezpiecznik jako pierwsza instrukcja, kod 2 bez żądań), `playwright.config.ts` (odczyt `.dev.vars`, odmowa przy wielu wpisach).

**Wskazówka planu — weryfikacja**: „refuse before sending any request” — **potwierdzona jako potrzebna** (dziś zero ochrony). „Challenge: people remember readonly” — **potwierdzona** (domyślnie `full`). „Avoid a guard whose default disables it” — **potwierdzona**: wartość domyślna trybu jest dziś najgroźniejsza; bezpiecznik musi działać bez ustawiania czegokolwiek.

### Bramki i hooki

- `.husky/pre-commit`: `npx lint-staged`; `package.json` `lint-staged` jak w tabeli.
- `package.json` `build:gated`: `npm run lint && npm run lint:ui && npm test && astro check && astro build`; `test:db`, `test:e2e`, `smoke`, `scenario` — poza nim (wymagają Dockera/serwera).
- `.claude/settings.json`: `permissions.allow` (npm, npx, node, git add/commit/diff/log/status/branch/checkout/stash, Read/Edit/Write), `ask` (curl, wget, git push), `deny` (`rm -rf *`); **brak `hooks`**; `.claude/settings.local.json` nie istnieje.
- Blok M3L3 w `CLAUDE.md`: model jakości „per edit → koniec tury → pre-commit → pre-push → CI”, skill `/10x-configure-hook` czyta bramki z §5.

## Code References

- `scripts/smoke.mjs:2-10,97-124,383` — domyślne wartości, tryby, wybór kroków
- `scripts/readiness-scenario.mjs:1-45` — wzorzec bezpiecznika (BASE_URL, `.dev.vars`, kod 2)
- `playwright.config.ts:8-34` — bezpiecznik e2e
- `package.json` — `scripts`, `lint-staged`
- `.husky/pre-commit` — `npx lint-staged`
- `.claude/settings.json` — uprawnienia, brak hooków
- `.github/workflows/ci.yml:18-24,42-81` — joby `ci` i `smoke`
- `context/changes/deployment/deployment-plan.md:15,118-151` — Workers Builds + `build:gated`
- `context/foundation/lessons.md` — wpisy „Never run the full smoke…”, „Workers Builds deploys…”, „Local full smoke…”
- `context/foundation/test-plan.md` §5 — tabela bramek

## Architecture Insights

- **Trzy kopie tej samej reguły „cel musi być lokalny”** (scenariusz, Playwright, docelowo smoke) — kandydat do wspólnego modułu w `scripts/` (np. `scripts/lib/local-target.mjs`), którego używają skrypty Node; `playwright.config.ts` (TS, ESM) może importować ten sam moduł. Decyzja dla `/10x-plan`.
- **Granica bramek**: deploy (Workers Builds) widzi tylko `build:gated` (bez Dockera); merge widzi ruleset (`ci` + `smoke` z Dockerem). Skoro merge na `main` = deploy, ruleset faktycznie chroni deploy dla wszystkiego, co przechodzi przez PR; `build:gated` jest drugą linią (i jedyną przy bypassie rulesetu).
- **Hooki agenta** to warstwa, której dziś nie ma: błędy lint/typów agent widzi dopiero przy commicie (lint) albo w CI (typecheck).

## Historical Context (from prior changes)

- `context/archive/2026-12-02-testing-readiness-data-to-score/` — bezpiecznik scenariusza (F2/F3 z impl-review).
- `context/archive/2026-12-02-testing-browser-critical-paths/` — bezpiecznik Playwrighta, `reuseExistingServer: false`, krok `astro preview stop`.
- `context/changes/deployment/deployment-plan.md` — decyzja: Workers Builds deployuje, `build:gated` jako bramka deployu.
- Sesja 2026-12-02: repo upublicznione, ruleset `main` z wymaganymi `ci` i `smoke` (poprawiony z `ci smoke`).

## Related Research

- `context/archive/2026-12-02-testing-access-and-input-bounds/research.md` — `--local` dla testów SQL.

## Open Questions

- **Kształt bezpiecznika smoke**: blokować pełny tryb poza localhost + lokalnym `.dev.vars` (jak scenariusz), czy dodatkowo zmienić domyślny `SMOKE_MODE` na `readonly` (pełny tylko jawnie) — decyzja `/10x-plan`.
- **Wspólny moduł bezpiecznika** vs trzy kopie — decyzja `/10x-plan`.
- **Zakres hooków** (per edit lint, koniec tury typecheck/testy?) — decyzja `/10x-plan`, wykonanie przez `/10x-configure-hook`.
