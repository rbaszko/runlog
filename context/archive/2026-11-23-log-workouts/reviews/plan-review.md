<!-- PLAN-REVIEW-REPORT -->

# Plan Review: Dodawanie treningów i lista (S-01)

- **Plan**: context/changes/log-workouts/plan.md
- **Mode**: Deep (weryfikacja inline)
- **Date**: 2026-11-23
- **Verdict**: REVISE → SOUND po triage
- **Findings**: 0 critical, 3 warnings, 3 observations

## Verdicts

| Dimension             | Verdict |
| --------------------- | ------- |
| End-State Alignment   | PASS    |
| Lean Execution        | PASS    |
| Architectural Fitness | WARNING |
| Blind Spots           | WARNING |
| Plan Completeness     | WARNING |

## Grounding

9/9 istniejących ścieżek ✓ (nowe pliki poprawnie nieobecne), symbole 3/4 ✓ (FormField bez inputMode/max — F2), brief↔plan ✓, Progress↔Phase 25/25 ✓

## Findings

### F1 — Plan nie mówi, na jakiej gałęzi powstają fazy 1–3

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Critical Implementation Details / Phase 4
- **Detail**: /10x-implement commituje po każdej fazie, bieżąca gałąź to main; push commita z fazy 2 przed `db push` zdeployuje /workouts bez tabeli na produkcji. Lokalnie istnieje gałąź `S-01`.
- **Fix**: Wszystkie fazy na gałęzi funkcjonalnej; PR → zielone CI → db push → merge.
- **Decision**: ACCEPTED (ryzyko odnotowane w plan-brief.md)

### F2 — FormField nie obsługuje inputMode ani max

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architectural Fitness
- **Location**: Phase 3 — Strona i wyspa formularza
- **Detail**: FormFieldProps (src/components/auth/FormField.tsx:8-20) nie ma inputMode/max, a plan zakłada ich użycie.
- **Fix**: Opcjonalne propsy `inputMode` i `max` w FormField (wstecznie kompatybilne).
- **Decision**: FIXED (Phase 3, zmiana #5)

### F3 — Migracja nie nadaje jawnie uprawnień (GRANT)

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 1 — Migracja tabeli treningów
- **Detail**: Plan polegał na domyślnych grantach Supabase dla public; bez grantu insert zwraca „permission denied”.
- **Fix**: `grant select, insert on public.workouts to authenticated;`, bez grantów dla anon.
- **Decision**: FIXED

### F4 — Znacznik w smoke vs format wyświetlania i strefa

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 4 — Rozszerzenie smoke testu
- **Detail**: `12.34` renderuje się jako `12,34 km`; „jutro” w CI (UTC) bywa „dziś” w Warszawie.
- **Fix**: Znacznik w formie renderowanej (przewyższenie 1000–9999 `m D+`); przyszła data = dziś + 2 dni.
- **Decision**: FIXED

### F5 — Formatowanie dat YYYY-MM-DD może przesunąć dzień

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Blind Spots
- **Location**: Phase 2 — Strona listy (src/lib/format.ts)
- **Detail**: `new Date("YYYY-MM-DD")` to północ UTC; formatowanie w strefie lokalnej poza Workers może pokazać dzień wcześniej.
- **Fix**: Formatować z `timeZone: "UTC"` lub z rozbitych części daty.
- **Decision**: FIXED

### F6 — Dwie nierozstrzygnięte drobnostki w kontraktach

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Completeness
- **Location**: Phase 3 (parseDuration), Phase 1 (kryterium 1.5)
- **Detail**: Miejsce `parseDuration` pozostawione implementerowi; brak procedury ręcznej weryfikacji RLS.
- **Fix**: `parseDuration` w src/lib/format.ts; procedura SQL z `set local role authenticated` + `request.jwt.claims`.
- **Decision**: FIXED
