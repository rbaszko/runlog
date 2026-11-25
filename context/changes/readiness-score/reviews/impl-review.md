<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Ocena gotowości 0–100 z kategorią i uzasadnieniem (S-03)

- **Plan**: context/changes/readiness-score/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-11-25
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 6 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

Uwagi: reguła zgodna ze wszystkimi decyzjami planu; fixture przykładu referencyjnego odtwarza wejścia PRD. EXTRA (łagodne/ujawnione): `defineConfig` zamiast `getViteConfig`, Badge outline, zdanie o oczekiwanym poziomie, zdanie w pustym stanie, dwa kroki smoke zamiast jednego, pola `unit`/`requiredWeeks`. `roadmap.md`: tylko status S-03 i `updated` (Prettier poszerzył kolumnę tabeli). Kryteria automatyczne powtórzone 2026-11-25: `npm test` 43/43, `lint:ui` 24 pliki, `build:gated` OK.

## Findings

### F1 — Błąd zmiennoprzecinkowy na progu składowej

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/readiness.ts:65, :127
- **Detail**: `Math.min(1, actual / threshold)` bez tolerancji. Bieg 50 km za 34 dni → próg objętości 30.000000000000004; biegacz z dokładnie 30 km/tydz. dostaje ratio 0.9999999999999999 i trafia do braków („30 km/tydz. z wymaganych 30 km/tydz.”). Zweryfikowane lokalnie (`node -e`). Ten sam mechanizm może przesunąć zaokrąglenie wyniku (79,4999… → 79 zamiast 80, inna kategoria).
- **Fix A ⭐ Recommended**: Zaokrąglać progi i wartości do 2 miejsc (`round2`) przed dzieleniem, a punkty składowych do 2 miejsc przed sumą; dodać test „50 km, 34 dni, 30 km/tydz. → mocna strona”.
  - Strength: Porównanie odpowiada temu, co widzi biegacz; przykład PRD nadal 85 (85,27).
  - Tradeoff: Drobna zmiana reguły (zaokrąglenia pośrednie) — opisać w komentarzu.
  - Confidence: HIGH — przypadek odtworzony; zaokrąglenie do 0,01 km jest poniżej dokładności danych (numeric(6,2)).
  - Blind spot: Nie sprawdzono wszystkich kombinacji dystans/dni po poprawce poza testami.
- **Fix B**: Porównanie z epsilonem (`actual >= threshold - 1e-9` → ratio 1).
  - Strength: Minimalna zmiana.
  - Tradeoff: Nie naprawia zaokrąglenia sumy; magiczna stała.
  - Confidence: MEDIUM.
  - Blind spot: Granica kategorii przy sumie.
- **Decision**: FIXED (Fix A) — round2: progi, wartości i punkty do 0,01 przed porównaniem i sumą; test 50 km / 34 dni

### F2 — Zduplikowane ID w ReadinessCard

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency (a11y)
- **Location**: src/components/target-race/ReadinessCard.astro:62,78
- **Detail**: `id="readiness-strengths"` / `id="readiness-gaps"` na sztywno; `/dev/ui` renderuje 3 karty z wynikiem, więc ID się powtarzają i `aria-labelledby` wskazuje złe nagłówki.
- **Fix**: Usunąć `aria-labelledby`/`id` z sekcji (nagłówek h3 wystarcza) albo dodać prop `idPrefix`.
- **Decision**: FIXED — usunięte id i aria-labelledby z sekcji

### F3 — Wartości z 1 miejscem po przecinku maskują brak

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/target-race/ReadinessCard.astro:25-35
- **Detail**: `maximumFractionDigits: 1` — 37,46 vs 37,5 wyświetla się jako „37,5 km z wymaganych 37,5 km” w brakach.
- **Fix**: Formatować do 2 miejsc (jak `formatDistance` w `src/lib/format.ts`), spójnie z zaokrągleniem z F1.
- **Decision**: FIXED — formatowanie do 2 miejsc po przecinku

### F4 — Podwójny komunikat po dacie biegu

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/target-race/index.astro:85, ReadinessCard.astro:110
- **Detail**: Karta biegu pokazuje „Data biegu minęła — wpisz nowy bieg.”, a karta oceny „Bieg już się odbył — wpisz nowy bieg docelowy…”.
- **Fix**: Nie renderować ReadinessCard dla `race-passed` (ostrzeżenie w karcie biegu wystarcza) albo skrócić tekst karty.
- **Decision**: FIXED — bez karty oceny dla race-passed (ostrzeżenie w karcie biegu); próbka usunięta z /dev/ui

### F5 — Widok rozpoznaje bieg płaski po `threshold === 0`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/components/target-race/ReadinessCard.astro:30
- **Detail**: Ukryte sprzężenie z implementacją reguły.
- **Fix**: Dodać `flatRace?: boolean` do `ReadinessComponent` (ustawiane w `readiness.ts`) i używać go w widoku.
- **Decision**: FIXED — pole flatRace w ReadinessComponent, widok czyta flagę

### F6 — Słabsze testy

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/readiness.test.ts
- **Detail**: Brak testu, że trening z `today + 1` nie wpływa na ocenę; tytuł `expectedLevel` używa `%d` (0,75 wyświetla się jako 0); test „0–100, liczba całkowita” mało restrykcyjny.
- **Fix**: Dodać test treningu z jutra, zmienić `%d` na `%s`, przy F1 dodać test granicy progu.
- **Decision**: FIXED — test treningu z jutra, %d → %s; asercja D+/km dopasowana do zaokrąglenia (4,55)

### F7 — Niezgrabny tekst „za mało danych”

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/target-race/ReadinessCard.astro:102-104
- **Detail**: „Za mało danych: treningi z 1 z 4 wymaganych tygodni (w ostatnich 12 tygodniach).”
- **Fix**: „Za mało danych: masz treningi w 1 z 4 wymaganych tygodni (z ostatnich 12). Dodaj treningi, aby zobaczyć ocenę.” (zachowuje „Za mało danych” dla smoke).
- **Decision**: FIXED — „masz treningi w N z 4 wymaganych tygodni (z ostatnich 12)”

### F8 — `listWorkouts` pobiera całą historię

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality (performance)
- **Location**: src/pages/target-race/index.astro:31
- **Detail**: Ocena używa 84 dni, a strona pobiera wszystkie treningi. Przy skali `small` bez znaczenia; izolacja OK (`user_id` + RLS).
- **Fix**: Zostawić; ewentualnie później funkcja serwisu z `.gte("workout_date", scoringWindowStart(today))`.
- **Decision**: SKIPPED — skala small; zapisane w follow-ups/review-fixes.md

### F9 — /dev/ui: notatka o stanie no-race bez próbki, odwrócona kolejność nagłówków

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/pages/dev/ui.astro (sekcja „Ocena gotowości”)
- **Detail**: Plan wymienia stan empty `no-race`, kitchen sink go nie pokazuje (obsługuje go pusty stan strony). Tytuły próbek h3 nad kartami z h2 (tylko dev).
- **Fix**: Dopisać w notatce, że `no-race` = pusty stan `/target-race` (bez karty oceny); tytuły próbek jako `<p>` zamiast h3.
- **Decision**: FIXED — notatka o stanach bez karty, tytuły próbek jako <p>
