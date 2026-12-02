<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Testy e2e krytycznych ścieżek w przeglądarce (faza 3 planu testów)

- **Plan**: context/changes/testing-browser-critical-paths/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-12-02
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kryteria automatyczne uruchomione ponownie 2026-12-02 (main `da22df5`): `npm run lint` exit 0; `prettier --check` test-plan.md OK; bezpiecznik — przy `.dev.vars` na produkcję `playwright test` odmawia startu; `npm run test:e2e` z lokalnym Supabase: 5 passed. Wyrocznia #1 (46/100 „Niegotowy”) przeliczona niezależnie z PRD + F1 — zgodna. Lokatory wyłącznie role/label/text, brak `waitForTimeout`, sprzątanie z asercją i nagłówkiem `Origin`, także po czerwonym przebiegu.

## Findings

### F1 — Bezpiecznik czyta pierwszy `SUPABASE_URL`, runtime ostatni

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: playwright.config.ts (bezpiecznik, wyrażenie `SUPABASE_URL`)
- **Detail**: Regex bierze pierwsze wystąpienie `SUPABASE_URL=`, a dotenv/wrangler używają ostatniego. `.dev.vars` z lokalnym URL, a niżej produkcyjnym, przejdzie bezpiecznik, a serwer połączy się z produkcją.
- **Fix**: Odmówić startu, gdy `SUPABASE_URL` występuje w `.dev.vars` więcej niż raz (lub sprawdzać ostatnie wystąpienie).
- **Decision**: FIXED — bezpiecznik odmawia, gdy SUPABASE_URL występuje w .dev.vars więcej niż raz (sprawdzone: odmowa przy 2 wpisach)

### F2 — `reuseExistingServer` lokalnie włączone, wbrew planowi

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Plan Adherence
- **Location**: playwright.config.ts (`webServer.reuseExistingServer: !process.env.CI`)
- **Detail**: Plan (Critical Implementation Details) zakładał `reuseExistingServer: false` lokalnie. Przy włączonym ponownym użyciu działający preview na 4399 jest używany bez przebudowy — także zbudowany z produkcyjnym `.dev.vars` (bezpiecznik sprawdza tylko plik w katalogu głównym, nie `dist/server/.dev.vars`) albo przed celowym zepsuciem (fałszywie zielony test). `test-stack.md` opisuje obecne zachowanie.
- **Fix A ⭐ Recommended**: `reuseExistingServer: false` zawsze; `test-stack.md` zaktualizować.
  - Strength: Zgodne z planem; każdy przebieg buduje bieżący kod z bieżącym `.dev.vars`, więc bezpiecznik obejmuje to, co faktycznie działa.
  - Tradeoff: Każdy lokalny przebieg buduje aplikację (~30 s); przy działającym innym preview tego projektu Astro odmówi startu — głośny błąd zamiast cichego użycia.
  - Confidence: HIGH — dokładnie ten scenariusz złapaliśmy ręcznie w fazie 2 (stary preview na porcie).
  - Blind spot: Szybkie iteracje lokalne są wolniejsze.
- **Fix B**: Zostawić ponowne użycie, ale bezpiecznik sprawdza też `dist/server/.dev.vars`.
  - Strength: Szybsze lokalne iteracje.
  - Tradeoff: Nie chroni przed nieaktualnym buildem (fałszywie zielone celowe zepsucie).
  - Confidence: MED — pokrywa tylko część ryzyka.
  - Blind spot: Preview z innego katalogu/brancha.
- **Decision**: FIXED (Fix A) — reuseExistingServer: false zawsze; test-stack.md zaktualizowany; e2e 5 passed

### F3 — Limit logowań lokalnego Supabase w jobie `smoke`

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml (job `smoke`), supabase/config.toml (`sign_in_sign_ups = 30`)
- **Detail**: W jednym jobie smoke (~10 wywołań auth), scenariusz (~4) i e2e (~5, z `retries: 2` do ~15) zbliżają się do 30 na 5 minut z jednego IP. Przekroczenie da błąd wyglądający jak usterka aplikacji.
- **Fix A ⭐ Recommended**: W CI podnieść limit przed `supabase start` (np. `sed` na `supabase/config.toml` tylko w workflow).
  - Strength: Usuwa przyczynę bez zmiany testów ani lokalnej konfiguracji.
  - Tradeoff: CI działa z inną wartością niż lokalnie (udokumentować w kroku).
  - Confidence: MED — liczby szacowane; dziś job przechodzi z zapasem przy braku ponowień.
  - Blind spot: Inne limity auth (np. token refresh).
- **Fix B**: `retries: 1` w CI.
  - Strength: Jedna linia w configu.
  - Tradeoff: Mniejsza odporność na niestabilność; limit nadal może się zbliżyć przy dalszym wzroście testów.
  - Confidence: MED.
  - Blind spot: Przyszłe testy auth.
- **Decision**: SKIPPED

### F4 — Nazwy plików inne niż w planie

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: tests/e2e/ (plan: `e2e/signin.spec.ts`, `e2e/readiness.spec.ts`)
- **Detail**: Katalog `tests/e2e/` (domyślny `/10x-e2e-setup`), dwa pliki zamiast `signin.spec.ts` (reguła „jeden test na plik”), `readiness-form.spec.ts`. Treść zgodna z kontraktem; test złego hasła zakłada własne konto zamiast konta z setupu (lepiej dla izolacji).
- **Fix**: Zaakceptować; nota w planie.
- **Decision**: FIXED — nota po implementacji w plan.md (katalog, podział plików, własne konto, krok astro preview stop, F2)

### F5 — Konto z setupu zostaje lokalnie

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: tests/e2e/auth.setup.ts
- **Detail**: Każdy przebieg zakłada konto `e2e-<czas>@test.local`, które nie jest usuwane. W CI baza jest niszczona (`supabase stop --no-backup`); lokalnie konta się kumulują w efemerycznej bazie (skill uznaje sesje setupu za oczekiwane).
- **Fix**: Zaakceptować; wspomnieć w §6.4.
- **Decision**: FIXED — wzmianka w test-plan.md §6.4 (konto z setupu zostaje lokalnie, świadomie)

### F6 — Helper hydratacji zakłada wyspy `client:load`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: tests/e2e/hydration.ts
- **Detail**: `astro-island[ssr]` znika po hydratacji, ale wyspa `client:visible`/`client:idle` poza ekranem nie zhydratuje się bez przewinięcia — helper czekałby do limitu czasu.
- **Fix**: Dopisać w komentarzu helpera założenie „tylko `client:load`”.
- **Decision**: FIXED — założenie client:load opisane w tests/e2e/hydration.ts

### F7 — Koszt CI: podwójny build i instalacja przeglądarki

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml (job `smoke`)
- **Detail**: Aplikacja budowana dwa razy (krok build i `webServer`), `--with-deps` bez cache przeglądarek — ok. 1–2 min na przebieg.
- **Fix**: Zostawić (czas akceptowalny); ewentualnie cache `~/.cache/ms-playwright` później.
- **Decision**: SKIPPED
