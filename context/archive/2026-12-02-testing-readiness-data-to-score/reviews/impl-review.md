<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Testy oceny gotowości od danych do wyniku (faza 1 planu testów)

- **Plan**: context/changes/testing-readiness-data-to-score/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-12-02
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Automatyczne kryteria uruchomione ponownie 2026-12-02: `npm test` 174/174, `npm run lint` exit 0, bezpiecznik (`BASE_URL` produkcji) exit 2, `prettier --check` test-plan.md OK. CI na `main` (14cf4dc): `ci`, `smoke`, Workers Builds — success. Wyrocznie testów przeliczone niezależnie z PRD + F1: wszystkie zgodne.

## Findings

### F1 — Daty scenariusza przesuwają się o dzień przy zmianie czasu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/readiness-scenario.mjs:30-33 (`warsawDate`), użycia przy zapisie treningów i biegu
- **Detail**: `warsawDate(offset)` liczy `Date.now() + offset × 86 400 000` i formatuje w Europe/Warsaw — to nie jest arytmetyka kalendarzowa. Uruchomienie zimą między 23:00 a 24:00 Warsaw (22–23 UTC w CI), gdy dziś−84 wypada w czasie letnim, daje datę dziś−83 → trening „spoza okna” wpada do okna i sprawdzenie oznaczeń pada; podobnie mogą przeskoczyć granice bloków tygodniowych przykładu referencyjnego. Każde wywołanie czyta też zegar osobno (przełom doby w trakcie przebiegu miesza dwa „dziś”).
- **Fix**: Wyznaczyć „dziś” Warsaw raz na początku i przesuwać datę kalendarzowo (`Date.UTC` + dni, jak `addDays` w `src/lib/dates.ts`).
- **Decision**: FIXED — „dziś” Warsaw wyznaczane raz, daty przesuwane kalendarzowo (Date.UTC)

### F2 — Domyślny localhost:4321 może być serwerem dev z produkcyjnym Supabase

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: scripts/readiness-scenario.mjs:4-6
- **Detail**: Bezpiecznik sprawdza tylko host aplikacji, nie Supabase. `lessons.md` („Local full smoke…”) opisuje dokładnie tę pułapkę: `npm run dev` człowieka na 4321 z `.dev.vars` wskazującym produkcyjny Supabase. Domyślny `BASE_URL=http://localhost:4321` i komentarz z takim przykładem prowadzą scenariusz (ok. 40 zapisów) prosto w nią.
- **Fix A ⭐ Recommended**: Bez domyślnego `BASE_URL` — skrypt wymaga go jawnie (CI już go podaje), komentarz użycia wskazuje procedurę z lessons.md (własny port, sprawdzony `dist/server/.dev.vars`).
  - Strength: Usuwa ścieżkę „odpaliłem bez zmiennych przy działającym dev”; zero kosztu dla CI.
  - Tradeoff: Nie chroni, gdy ktoś jawnie poda 4321 serwera dev.
  - Confidence: HIGH — CI ustawia `BASE_URL`, lessons opisuje ten scenariusz.
  - Blind spot: Nie weryfikuje faktycznego celu Supabase.
- **Fix B**: Dodatkowo wymagać jawnej zgody `SCENARIO_ALLOW_WRITES=1` (ustawionej w CI).
  - Strength: Dwa świadome kroki przed zapisem.
  - Tradeoff: Kolejna zmienna do zapamiętania; nadal nie sprawdza Supabase.
  - Confidence: MED — skuteczne, ale to ta sama klasa ochrony co Fix A.
  - Blind spot: Jak wyżej.
- **Decision**: FIXED (Fix A + sprawdzenie Supabase) — BASE_URL wymagany jawnie; odmowa, gdy .dev.vars w repo ma SUPABASE_URL spoza localhost

### F3 — Brak przerwania po nieudanej rejestracji lub logowaniu

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/readiness-scenario.mjs (signUpAndIn i dalsze zapisy biegaczy A/B)
- **Detail**: Gdy signup/signin się nie powiedzie (np. cel z produkcyjnym Supabase i włączonym potwierdzaniem e-maila), skrypt i tak wysyła kolejne ~35 żądań zapisu.
- **Fix**: Kończyć skrypt (`exit 1`) zaraz po nieudanym `signUpAndIn`.
- **Decision**: FIXED — exit 1 po nieudanej rejestracji/logowaniu, przed zapisem treningów

### F4 — Słaba asercja punktów regularności 8/12

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/readiness.test.ts (przypadek „8 z 12 tygodni”)
- **Detail**: `points < 15` przepuści regresję dającą 0 albo 14,99 pkt.
- **Fix**: Asercja dokładnej wartości wyliczonej ręcznie z PRD: 66,67 / 75 × 15 = 13,33.
- **Decision**: FIXED — asercja dokładnej wartości 13,33 z PRD

### F5 — Scenariusz porównuje liczbę i unikalność id, nie tożsamość

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: scripts/readiness-scenario.mjs (sprawdzenia listy)
- **Detail**: Plan mówi „zbiór id z linków = zbiór 31 id dodanych przez A”; skrypt sprawdza 31 unikalnych pozycji. Przeciek treningów B i tak zmieniłby liczbę, więc ryzyko niskie.
- **Fix**: Zostawić; ewentualnie dopisać w planie, że tożsamość pokrywa sprawdzenie izolacji B.
- **Decision**: SKIPPED

### F6 — eslint.config.js zmieniony poza planem

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: eslint.config.js:76
- **Detail**: Dodany global `URL` dla `scripts/**/*.mjs` (bezpiecznik używa `new URL`). Uzasadnione i nieszkodliwe; nie było na liście zmian w planie.
- **Fix**: Brak — odnotowane w commicie fbf9cf3.
- **Decision**: ACCEPTED — uzasadniona zmiana (global URL dla bezpiecznika)

### F7 — Błąd smoke ukrywa wynik scenariusza w CI

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: .github/workflows/ci.yml:53-58
- **Detail**: Krok działa z `bash -e`; gdy smoke padnie, scenariusz się nie uruchomi. Job i tak jest czerwony (blokada merge działa), tylko diagnostyka jest uboższa.
- **Fix**: Zostawić; ewentualnie uruchomić scenariusz także po błędzie smoke i zwrócić łączny kod.
- **Decision**: SKIPPED
