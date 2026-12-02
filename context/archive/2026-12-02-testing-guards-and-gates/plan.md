# Bezpieczniki testów zapisujących i bramki jakości — plan wdrożenia (faza 4 planu testów)

## Overview

Zamknąć ryzyko #5 z `context/foundation/test-plan.md` (test zapisujący trafia w produkcyjny Supabase) jedną, przetestowaną regułą „cel musi być lokalny”, użytą przez wszystkie trzy testy zapisujące (smoke, scenariusz, e2e), oraz doprowadzić bramki jakości do stanu „opisane = wpięte”: §5 i `lessons.md` mówią prawdę, a agent dostaje hooki na edycję i koniec tury.

## Current State Analysis

- `scripts/smoke.mjs:5-6` — `BASE_URL` domyślnie `http://localhost:4321` (port `npm run dev` człowieka, z produkcyjnym `.dev.vars`), `SMOKE_MODE` domyślnie `full`; `:7-10` waliduje tylko wartość trybu; `:383` dokleja `writeSteps` (rejestracja 2 kont, treningi, bieg, usunięcie konta). Zero ochrony celu.
- Reguła „cel lokalny” istnieje w dwóch rozjechanych kopiach:
  - `scripts/readiness-scenario.mjs:11-45` — jawny lokalny `BASE_URL`; `.dev.vars` w repo: **pierwszy** wpis `SUPABASE_URL`, brak pliku **przepuszcza**.
  - `playwright.config.ts:8-33` — `.dev.vars` wymagany, **odmowa przy wielu wpisach** (runtime bierze ostatni).
  - Żadna nie patrzy na `dist/server/.dev.vars`, który faktycznie czyta `astro preview` (build kopiuje go z repo — lessons.md „Local full smoke…”).
- Bramki (research §Summary 3): pre-commit = eslint + `check-ui-literals` + prettier (bez typecheck); `build:gated` przed deployem w Workers Builds; CI `ci` + `smoke` wymagane rulesetem; **brak hooków agenta** (`.claude/settings.json` ma tylko `permissions`).
- Dokumentacja nieaktualna: `lessons.md` („prywatne repo, brak ochrony gałęzi”, „`build:gated` is the only gate”), §5 (pre-commit „typecheck”, brak pgTAP i hooków, integration/e2e opisane jako przyszłe), §6.5 (smoke: „TBD”).

## Desired End State

- `node scripts/smoke.mjs` bez `BASE_URL`, z nielokalnym `BASE_URL` w trybie `full`, albo z `.dev.vars` (repo lub `dist/server`) wskazującym nielokalny Supabase / mającym kilka wpisów / nieistniejącym — kończy się kodem 2 i komunikatem, **zanim wyśle jakiekolwiek żądanie**. `SMOKE_MODE=readonly BASE_URL=https://runlog.rbaszko.workers.dev npm run smoke` działa jak dziś.
- Smoke, scenariusz i `playwright.config.ts` korzystają z jednej czystej funkcji w `src/lib/local-target.ts`, pokrytej testami Vitest.
- CI ma negatywny krok, który dowodzi odmowy na celu `https://smoke.invalid` (nierozwiązywalny — błąd bezpiecznika nie zapisze nigdzie danych); pełny smoke, scenariusz i e2e w CI pozostają zielone.
- §5 i `lessons.md` opisują bramki zgodnie z repo; hooki Claude Code (po edycji: eslint edytowanego pliku; koniec tury: `astro check` + vitest) są skonfigurowane, udowodnione na celowo zepsutym pliku i opisane w §5/§6.5/§6.6; faza 4 w §3 = `complete` po wdrożeniu.

### Key Discoveries:

- Node 26.13 importuje `.ts` z `.mjs` natywnie (sprawdzone w sesji planowania: `import { f } from "./m.ts"` → OK); CI używa `node-version: 26` (`.github/workflows/ci.yml:16,35`).
- Vitest obejmuje `src/**/*.test.ts` (`vitest.config.*:11`) — moduł w `src/lib/` jest testowalny bez zmiany konfiguracji (CLAUDE.md: testy tylko dla czystych modułów w `src/lib/`).
- CI tworzy `.dev.vars` jednym wpisem `SUPABASE_URL=http://127.0.0.1:54321` (`ci.yml:50-53`) i uruchamia `BASE_URL=http://localhost:4321 npm run smoke` / `npm run scenario` (`ci.yml:56-60`) — nowa reguła je przepuszcza bez zmian w wywołaniach.
- ESLint ma osobny blok dla `scripts/**/*.mjs` (`eslint.config.*:73-74`).

## What We're NOT Doing

- Nie zmieniamy domyślnego `SMOKE_MODE` (zostaje `full`) — ochronę daje sprawdzenie celu, nie tryb (decyzja planu: zmiana trybu mogłaby po cichu osłabić CI).
- Nie chronimy ręcznego `npx supabase test db` bez `--local` (udokumentowane w §6.5; `npm run test:db` ma flagę).
- Nie dodajemy pgTAP/e2e/smoke do `build:gated` (wymagają Dockera; chroni je ruleset).
- Nie konfigurujemy git pre-push ani nowych menedżerów hooków; nie zmieniamy rulesetu ani Workers Builds.
- Nie piszemy nowych testów funkcjonalnych aplikacji — tylko testy samej reguły bezpiecznika.
- Nie testujemy negatywnie na adresie produkcji (porażka takiego testu = zapis na produkcji).

## Implementation Approach

Najpierw czysta reguła z testami (najtańszy sygnał, wszystkie przypadki brzegowe), potem jej podpięcie w trzech miejscach z dowodem przez celowe zepsucie i negatywnym krokiem CI, potem prawda w dokumentacji (z niej czyta `/10x-configure-hook`), na końcu hooki agenta.

## Critical Implementation Details

- **Kolejność w smoke**: bezpiecznik musi być pierwszą instrukcją wykonywaną przed zbudowaniem listy kroków i przed pierwszym `request()` — w tym przed jakimkolwiek `fetch` wywołanym przy imporcie. Wywołanie `process.exit(2)` przed `steps`.
- **Które pliki `.dev.vars`**: smoke i scenariusz sprawdzają repo `.dev.vars` **i** `dist/server/.dev.vars` (każdy istniejący musi przejść; przynajmniej jeden musi istnieć). Playwright sprawdza tylko repo `.dev.vars` (wymagany) — `webServer` sam robi build, więc `dist/` sprzed startu jest nieaktualny.
- **Import `.ts` w skryptach**: Node wymaga składni wymazywalnej (bez `enum`, parameter properties, namespace) w `src/lib/local-target.ts`; import z rozszerzeniem `.ts`. Jeśli `astro check`/ESLint lub CI odrzuci import — fallback: moduł `scripts/lib/local-target.mjs` + `include` Vitesta rozszerzone o `scripts/**/*.test.mjs` (odnotować w planie jako notę fazy 1).

## Phase 1: Wspólna reguła „cel lokalny” + testy jednostkowe

### Overview

Czysta funkcja decyzji (bez `fs`, bez `process`) w `src/lib/local-target.ts`, z testami Vitest pokrywającymi przypadki brzegowe obu dzisiejszych kopii i lukę `dist/server`.

### Changes Required:

#### 1. Moduł reguły

**File**: `src/lib/local-target.ts`

**Intent**: Jedno źródło prawdy dla pytania „czy test zapisujący może ruszyć na tym celu?”, z komunikatami odmowy gotowymi do wypisania.

**Contract**: Eksportuje `LOCAL_HOSTS` (`localhost`, `127.0.0.1`, `[::1]`), `isLocalUrl(url): boolean` (nieczytelny URL → `false`) i funkcję oceny, np. `checkWriteTarget({ baseUrl, devVarsFiles })`, gdzie `devVarsFiles` to lista `{ label, content | null }` (null = plik nie istnieje); zwraca `{ ok: true }` albo `{ ok: false, reasons: string[] }`. Reguły: `baseUrl` (gdy podany do sprawdzenia) wymagany i lokalny; co najmniej jeden plik istnieje; w każdym istniejącym dokładnie jeden wpis `SUPABASE_URL` (regex jak w `playwright.config.ts:22`) i jego host lokalny. Składnia wymazywalna (Node type stripping).

#### 2. Testy

**File**: `src/lib/local-target.test.ts`

**Intent**: Udowodnić każdą gałąź reguły, w tym te, w których dzisiejsze kopie się różnią.

**Contract**: Przypadki: trzy lokalne hosty przechodzą; produkcja (`https://runlog.rbaszko.workers.dev`), `https://smoke.invalid`, pusty i nieczytelny `BASE_URL` odrzucone; `.dev.vars` z produkcyjnym Supabase, z dwoma wpisami (lokalny + produkcyjny w obu kolejnościach), z wpisem w cudzysłowie, z komentarzem, bez wpisu — zgodnie z regułą; brak wszystkich plików → odmowa; repo lokalne + `dist/server` produkcyjne → odmowa (luka z research).

### Success Criteria:

#### Automated Verification:

- Testy reguły przechodzą: `npx vitest run src/lib/local-target.test.ts`
- Cały zestaw unit, lint i typy przechodzą: `npm test && npm run lint && npx astro check`
- Mutacja: zamiana porównania hosta na zawsze-`true` w `local-target.ts` czerwieni testy (przywrócone po sprawdzeniu)

**Implementation Note**: Po zielonej automatyce pauza na potwierdzenie przed fazą 2.

---

## Phase 2: Bezpiecznik smoke + przepięcie scenariusza i Playwrighta + negatywny krok CI

### Overview

Podpiąć regułę w trzech miejscach, usunąć zduplikowaną logikę, dodać do CI dowód odmowy bez ryzyka zapisu.

### Changes Required:

#### 1. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Pełny tryb rusza tylko na udowodnionym lokalnym celu; readonly działa wszędzie, także na produkcji.

**Contract**: `BASE_URL` wymagany zawsze (bez wartości domyślnej; odmowa kodem 2 z przykładem wywołania). Dla `SMOKE_MODE=full`: wczytanie repo `.dev.vars` i `dist/server/.dev.vars` (brak pliku = `null`) i `checkWriteTarget`; odmowa kodem 2 z powodami i odesłaniem do lessons.md przed zbudowaniem `steps`. Komentarz nagłówka (`:1-3`) opisuje nowe zasady.

#### 2. Scenariusz

**File**: `scripts/readiness-scenario.mjs`

**Intent**: Ta sama reguła zamiast własnej kopii; zachowanie się zaostrza (wiele wpisów, `dist/server`, brak pliku → odmowa).

**Contract**: Bezpiecznik `:11-45` zastąpiony wywołaniem modułu z tymi samymi plikami co smoke; nadal pierwsza instrukcja przed żądaniami, kod 2; reszta scenariusza bez zmian.

#### 3. Playwright

**File**: `playwright.config.ts`

**Intent**: Ta sama reguła dla e2e, bez zmiany zachowania (już był najostrzejszy).

**Contract**: `LOCAL_HOSTS`/`hostOf`/regex zastąpione modułem; sprawdzany tylko repo `.dev.vars` (wymagany); komunikaty `throw new Error` zachowują sens.

#### 4. Negatywny krok CI

**File**: `.github/workflows/ci.yml` (job `smoke`, przed krokiem smoke + scenariusz)

**Intent**: Każdy PR dowodzi, że pełny smoke na nielokalnym celu odmawia, a porażka bezpiecznika nie może nigdzie zapisać danych.

**Contract**: Krok uruchamia `BASE_URL=https://smoke.invalid npm run smoke` i przechodzi wyłącznie przy kodzie wyjścia 2 (inny kod, w tym 0 i 1, failuje job); analogicznie `npm run scenario`.

### Success Criteria:

#### Automated Verification:

- Lint, testy i typy przechodzą: `npm run lint && npm test && npx astro check`
- Odmowa bez żądań: `node scripts/smoke.mjs` (bez `BASE_URL`), `BASE_URL=https://smoke.invalid node scripts/smoke.mjs` i `BASE_URL=http://localhost:4321 node scripts/smoke.mjs` przy produkcyjnym `.dev.vars` kończą się kodem 2 i nie wypisują żadnej linii `PASS`/`FAIL`
- Readonly na produkcji działa: `SMOKE_MODE=readonly BASE_URL=https://runlog.rbaszko.workers.dev npm run smoke` → „All smoke steps passed”
- Scenariusz odmawia przy produkcyjnym `.dev.vars` i przy `BASE_URL=https://smoke.invalid` (kod 2)
- Lokalnie z lokalnym Supabase (procedura lessons.md): pełny smoke, scenariusz i `npm run test:e2e` zielone; po wszystkim `.dev.vars` przywrócony i przebudowany
- Celowe zepsucie: usunięcie wywołania bezpiecznika w smoke sprawia, że negatywny krok CI (uruchomiony lokalnie tą samą komendą) failuje; przywrócone
- CI na PR zielone (`ci`, `smoke` z nowym krokiem negatywnym)

**Implementation Note**: Po zielonej automatyce pauza na potwierdzenie przed fazą 3.

---

## Phase 3: §5 i `lessons.md` zgodne z repo

### Overview

Źródło bramek dla `/10x-configure-hook` i dla agentów musi opisywać stan faktyczny, zanim hooki zaczną z niego czytać.

### Changes Required:

#### 1. Tabela bramek

**File**: `context/foundation/test-plan.md` §5 „Quality Gates”

**Intent**: Każdy wiersz = bramka, która faktycznie działa tam, gdzie tabela mówi.

**Contract**: Pre-commit: lint + UI literals (bez typecheck); typecheck: `build:gated` + CI `ci`; nowe wiersze: pgTAP (`npm run test:db`, CI `smoke`), hooki agenta (planned → wypełnia faza 4); integration/scenariusz i e2e: „required (ruleset)”, wpięte w job `smoke`; bezpiecznik: lokalnie + CI (krok negatywny); kolumna „Where” odróżnia `build:gated`/Workers Builds (deploy) od rulesetu (merge).

#### 2. Wpis w lessons.md

**File**: `context/foundation/lessons.md`, wpis „Workers Builds deploys every push to main; `build:gated` is the only gate”

**Intent**: Poprawiony w miejscu (decyzja planu), żeby agent nie stosował fałszywej reguły.

**Contract**: Nowy tytuł i treść: Workers Builds deployuje każdy push na `main` i nie czeka na Actions; merge chroni ruleset (`ci` + `smoke`, PR wymagany, repo publiczne); deploy chroni `build:gated`; nowe kontrole bez Dockera → `build:gated` **i** CI, z Dockerem → job `smoke`. Wpis „Never run the full smoke…” uzupełniony o to, że smoke sam odmawia (kod 2), ale reguła readonly zostaje.

### Success Criteria:

#### Automated Verification:

- Formatowanie dokumentów: `npx prettier --check context/foundation/test-plan.md context/foundation/lessons.md`
- Każda komenda wymieniona w §5 istnieje w `package.json` `scripts` lub `ci.yml` (sprawdzenie skryptem/grep)

#### Manual Verification:

- Przegląd §5 i wpisu lessons.md: każde zdanie zgodne z `package.json`, `.husky/pre-commit`, `ci.yml` i rulesetem

**Implementation Note**: Po zielonej automatyce pauza na potwierdzenie przed fazą 4.

---

## Phase 4: Hooki agenta przez `/10x-configure-hook` + domknięcie dokumentacji

### Overview

Uruchomić `/10x-configure-hook`, który czyta §5, audytuje `.claude/settings.json` (zachowując `permissions`) i dodaje hooki Claude Code w dwóch momentach, każdy udowodniony na zepsutym i czystym pliku.

### Changes Required:

#### 1. Konfiguracja hooków

**File**: `.claude/settings.json` (+ skrypty hooków w katalogu wskazanym przez skill, np. `.claude/hooks/`)

**Intent**: Agent widzi błędy lint w trakcie pracy, a typy i testy przed oddaniem tury — dziś typy widzi dopiero CI.

**Contract**: Po edycji (Edit/Write): `eslint` tylko edytowanego pliku `*.{ts,tsx,astro}` + `check-ui-literals` dla tego pliku; bez `--fix` na całym projekcie. Koniec tury (Stop): przy zmianach w kodzie w turze (`git diff`) `astro check` + `vitest related` dla zmienionych plików; najwyżej jedno ponowienie (flaga „already continued”). Sygnał zwrotny kanałem, który faktycznie dociera do agenta (wg `references/anthropic.md` skilla). `permissions` bez zmian; diff konfiguracji pokazany.

#### 2. Domknięcie dokumentacji

**File**: `context/foundation/test-plan.md` §5 (wiersz hooków), §6.5 (smoke: reguła i jak uruchamiać), §6.6 (nota fazy 4), §3 (faza 4 → `complete` przez `/10x-test-plan`)

**Intent**: Cookbook mówi, jak bezpiecznie uruchamiać każdy test zapisujący i jakie hooki działają.

**Contract**: §6.5: „Smoke: pełny tryb odmawia (kod 2) bez jawnego, lokalnego `BASE_URL` i lokalnego `.dev.vars` (repo + `dist/server`); readonly wszędzie; nowy skrypt zapisujący używa `src/lib/local-target.ts`” — zastępuje „TBD”.

### Success Criteria:

#### Automated Verification:

- Hook po edycji udowodniony próbką JSON: celowo zepsuty plik `.ts` → komunikat dociera do agenta (kanał sygnału), czysty plik → cisza; błąd przywrócony
- Hook końca tury udowodniony próbką JSON: błąd typu → blokada z komunikatem; ponowne wywołanie z flagą „already continued” → przepuszcza; czysty stan → przepuszcza
- `.claude/settings.json` to poprawny JSON z zachowanymi `permissions`: `node -e "JSON.parse(require('fs').readFileSync('.claude/settings.json'))"`
- Lint, testy i typy przechodzą: `npm run lint && npm test && npx astro check`

**Implementation Note (2026-12-02)**: Hook końca tury uruchamia cały `npm test` zamiast `vitest related` — trwa 4 s i łapie też czerwony test w module tylko zaimportowanym (§6.6 test-plan.md). Dowód hooków to zacommitowany test `scripts/__tests__/agent-hooks.test.mjs` (`npm run test:hooks`, własny `vitest.hooks.config.ts`, poza `npm test`/`build:gated` — decyzja użytkownika), wymagany przez `/10x-configure-hook`; skrypty hooków w Node, bo Git Bash nie ma `jq`.

#### Manual Verification:

- W nowej sesji agent po celowym błędzie w edytowanym pliku sam go poprawia (hook dociera)
- §5/§6.5/§6.6 przeczytane i zgodne z repo

---

## Testing Strategy

### Unit Tests:

- `src/lib/local-target.test.ts`: wszystkie gałęzie reguły (hosty, wiele wpisów, brak plików, `dist/server`, nieczytelne URL-e).

### Integration Tests:

- Negatywny krok CI (`smoke.invalid`) dla smoke i scenariusza; pełny smoke, scenariusz i e2e w CI z lokalnym Supabase jako dowód, że reguła nie blokuje prawowitych przebiegów.

### Manual Testing Steps:

1. Przy działającym `npm run dev` (produkcyjny `.dev.vars`) `npm run smoke` → kod 2, zero żądań.
2. `SMOKE_MODE=readonly BASE_URL=https://runlog.rbaszko.workers.dev npm run smoke` → zielono.
3. Celowy błąd lint w edycji agenta → hook zgłasza, agent poprawia.

## Performance Considerations

Hook końca tury dodaje czas `astro check` (kilkadziesiąt sekund) tylko w turach ze zmianami w kodzie; hook po edycji lintuje jeden plik.

## References

- Research: `context/changes/testing-guards-and-gates/research.md`
- Wzorzec bezpiecznika: `scripts/readiness-scenario.mjs:11-45`, `playwright.config.ts:8-33`
- Bramki: `.github/workflows/ci.yml`, `package.json`, `.husky/pre-commit`, `.claude/settings.json`
- Skill hooków: `.claude/skills/10x-configure-hook/` (`references/anthropic.md`)
- Poprzednie fazy: `context/archive/2026-12-02-testing-readiness-data-to-score/`, `context/archive/2026-12-02-testing-browser-critical-paths/`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Wspólna reguła „cel lokalny” + testy jednostkowe

#### Automated

- [x] 1.1 Testy reguły przechodzą: `npx vitest run src/lib/local-target.test.ts` — 7616bba
- [x] 1.2 Cały zestaw unit, lint i typy przechodzą: `npm test && npm run lint && npx astro check` — 7616bba
- [x] 1.3 Mutacja: zamiana porównania hosta na zawsze-`true` w `local-target.ts` czerwieni testy (przywrócone po sprawdzeniu) — 7616bba

### Phase 2: Bezpiecznik smoke + przepięcie scenariusza i Playwrighta + negatywny krok CI

#### Automated

- [x] 2.1 Lint, testy i typy przechodzą: `npm run lint && npm test && npx astro check` — 24d6a3f
- [x] 2.2 Odmowa bez żądań: brak `BASE_URL`, `smoke.invalid` i `localhost:4321` przy produkcyjnym `.dev.vars` → kod 2, zero linii `PASS`/`FAIL` — 24d6a3f
- [x] 2.3 Readonly na produkcji działa: „All smoke steps passed” — 24d6a3f
- [x] 2.4 Scenariusz odmawia przy produkcyjnym `.dev.vars` i przy `smoke.invalid` (kod 2) — 24d6a3f
- [x] 2.5 Lokalnie z lokalnym Supabase: pełny smoke, scenariusz i `npm run test:e2e` zielone; `.dev.vars` przywrócony i przebudowany — 24d6a3f
- [x] 2.6 Celowe zepsucie: bez wywołania bezpiecznika negatywny krok CI failuje; przywrócone — 24d6a3f
- [x] 2.7 CI na PR zielone (`ci`, `smoke` z nowym krokiem negatywnym) — 24d6a3f

### Phase 3: §5 i `lessons.md` zgodne z repo

#### Automated

- [x] 3.1 Formatowanie dokumentów: `npx prettier --check` na test-plan.md i lessons.md — 6e5f83b
- [x] 3.2 Każda komenda wymieniona w §5 istnieje w `package.json` `scripts` lub `ci.yml` — 6e5f83b

#### Manual

- [x] 3.3 Przegląd §5 i wpisu lessons.md: każde zdanie zgodne z repo i rulesetem — 6e5f83b

### Phase 4: Hooki agenta przez `/10x-configure-hook` + domknięcie dokumentacji

#### Automated

- [x] 4.1 Hook po edycji udowodniony próbką JSON (zepsuty plik → sygnał do agenta, czysty → cisza) — bdf4133
- [x] 4.2 Hook końca tury udowodniony próbką JSON (błąd typu → blokada, „already continued” → przepuszcza, czysto → przepuszcza) — bdf4133
- [x] 4.3 `.claude/settings.json` poprawny JSON z zachowanymi `permissions` — bdf4133
- [x] 4.4 Lint, testy i typy przechodzą: `npm run lint && npm test && npx astro check` — bdf4133

#### Manual

- [x] 4.5 W nowej sesji agent sam poprawia celowy błąd zgłoszony przez hook — ręcznie potwierdzone 2026-12-02
- [x] 4.6 §5/§6.5/§6.6 przeczytane i zgodne z repo — ręcznie potwierdzone 2026-12-02
