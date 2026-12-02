# Testy oceny gotowości od danych do wyniku — plan wdrożenia (faza 1 planu testów)

## Overview

Faza 1 z `context/foundation/test-plan.md` §3 („Ocena: od danych do wyniku”, ryzyka #1, #2, #3). Dokładamy testy jednostkowe na niepokryte granice reguły oraz scenariusz HTTP, który przechodzi drogę „dane zapisane przez aplikację → wynik na `/target-race` i oznaczenia na `/workouts`” na zbudowanej aplikacji z lokalnym Supabase, uruchamiany lokalnie i w CI. Kod aplikacji się nie zmienia.

## Current State Analysis

- Strona oceny podaje regule wprost `listWorkouts` i `todayInAppZone()` (`src/pages/target-race/index.astro:18,30-37`); żaden test nie sprawdza tej ścieżki z wynikiem liczbowym — smoke widzi tylko „Za mało danych” przy jednym treningu (`scripts/smoke.mjs:252-261`).
- Lista i ocena dzielą definicję okna (`isCountedTowardScore`: `src/pages/workouts/index.astro:76`, `src/lib/dates.ts:56-58`), ale nic nie pilnuje, że tak zostanie, ani że strony listy (po 4, `src/lib/pagination.ts:6`) dają razem komplet treningów.
- `src/lib/readiness.test.ts` (24 przypadki) pokrywa większość granic z PRD; brakuje: wyniku na granicy kategorii przez całą regułę, niecałkowitej liczby tygodni do startu i regularności równo 75% (`research.md` → „Ryzyko #3”).
- Reguła zaokrągla składowe do 0,01 przed sumą (decyzja F1, `context/archive/2026-11-25-readiness-score/reviews/impl-review.md:27-44`); archiwalne `plan.md:36` („tylko wynik końcowy”) jest nieaktualne.

## Desired End State

- `npm test` zawiera przypadki granic z ręcznie wyliczoną wyrocznią (PRD + F1).
- `npm run scenario` (tylko localhost) zakłada dwóch biegaczy, zapisuje przez API przykład referencyjny PRD przesunięty względem „dziś” i sprawdza: `/target-race` pokazuje 85 i „Gotowy”; trening sprzed okna i dane drugiego biegacza nie zmieniają wyniku; wszystkie strony `/workouts` razem dają dokładnie dodane treningi bez duplikatów, z oznaczeniem „Liczy się do oceny” wyłącznie dla treningów w oknie.
- Job `smoke` w CI uruchamia scenariusz po smoke; ruleset wymaga zielonego `smoke`, więc scenariusz blokuje merge.
- `test-plan.md` §6 opisuje oba wzorce.

### Key Discoveries:

- Lokalny auth nie wymaga potwierdzania e-maila (`supabase/config.toml:209`) — scenariusz może założyć konto i od razu się zalogować, jak smoke (`scripts/smoke.mjs:124-145`).
- Formularz treningu: `workoutDate`, `distanceKm` (przecinek dziesiętny), `elevationGainM`, `duration` (`scripts/smoke.mjs:72-74`); biegu: `name`, `raceDate`, `distanceKm`, `elevationGainM` (`scripts/smoke.mjs:93-95`); „dziś” liczone w Europe/Warsaw (`scripts/smoke.mjs:34-37`).
- Pozycja listy: link `href="/workouts/<uuid>/edit"` oraz „Liczy się do oceny” (badge) albo `sr-only` „Nie liczy się do oceny” (`src/components/workouts/WorkoutListItem.astro:24-28`).
- Wynik w karcie: `readiness.score`, `/100`, kategoria w `Badge` (`src/components/target-race/ReadinessCard.astro:51-55`).
- Pełny smoke i każdy test zapisujący — tylko lokalnie/CI z lokalnym Supabase (`context/foundation/lessons.md`).

## What We're NOT Doing

- Zmian w regule, serwisach, stronach ani zaokrąglaniu (F1 utrwalamy testem, nie zmieniamy).
- Testu „treningu z jutra” w scenariuszu — przez aplikację nieosiągalny (`src/lib/validation/workout.ts:91`), pokryty jednostkowo (`src/lib/readiness.test.ts:127-131`).
- Bezpiecznika dla `scripts/smoke.mjs` i hooków — faza 4 planu testów.
- Refaktoru `scripts/smoke.mjs` (pomocniki HTTP duplikujemy w nowym skrypcie świadomie).
- Vitest z klientem Supabase, Playwright, testów RLS dla `target_races` (faza 2/3 planu testów).
- Zmian w §2 `test-plan.md` (korekty z research — przez `/10x-test-plan`).

## Implementation Approach

Najtańsza warstwa najpierw: unit dla czystej reguły (sekundy, zero infrastruktury), potem scenariusz HTTP w infrastrukturze, którą CI już ma (preview + lokalny Supabase), na końcu podpięcie w CI i cookbook. Wyrocznie pochodzą z PRD (przykład referencyjny 85), z ręcznych wyliczeń według tabel PRD i z decyzji F1 — nigdy z wywołania `computeReadiness` ani przepisania jej wzoru.

## Critical Implementation Details

- **Proces preview w CI**: w `.github/workflows/ci.yml` preview startuje w tle (`npm run preview -- --port 4321 &`) w tym samym kroku co smoke. Scenariusz uruchomić w tym samym kroku po smoke (albo upewnić się, że proces przeżywa granicę kroku) — inaczej scenariusz trafi w zamknięty port.
- **Daty względem „dziś” Warsaw**: wszystkie daty treningów i biegu liczyć od `todayInAppZone`-zgodnej daty (jak `warsawDate` w smoke), żeby wynik nie zależał od dnia ani godziny uruchomienia. Uruchomienie dokładnie na przełomie doby Warsaw między zapisem a odczytem może dać fałszywy wynik — akceptowane, nie obchodzić.

## Phase 1: Granice reguły (unit)

### Overview

Zamknąć luki ryzyka #3 w `src/lib/readiness.test.ts` przypadkami z ręcznie wyliczoną wyrocznią.

### Changes Required:

#### 1. Wynik na granicy kategorii przez całą regułę

**File**: `src/lib/readiness.test.ts`

**Intent**: Sprawdzić, że `computeReadiness` (nie tylko `readinessCategory`) zwraca właściwy wynik i kategorię na granicach 49/50 i 79/80, w tym przypadek, gdzie decyzja F1 przesądza o kategorii. Regresja: zmiana zaokrąglania lub progów przesuwa biegacza do innej kategorii bez śladu w testach.

**Contract**: Nowy `describe` z `it.each`. Dane: bieg płaski 100 km, 0 m, data ≥ 12 tygodni od `TODAY` (poziom 50% → progi: najdłuższy 25 km, objętość 35 km/tydz.); 4 bloki tygodniowe, w każdym 1 trening o dystansie d → regularność 0 pkt, przewyższenie 25 pkt. Wyrocznia (ręcznie z PRD + F1, wpisać wyliczenie w komentarzu testu):

| d (km) | najdłuższy | objętość | suma  | wynik | kategoria                                            |
| ------ | ---------- | -------- | ----- | ----- | ---------------------------------------------------- |
| 11,90  | 14,28      | 10,20    | 49,48 | 49    | Niegotowy                                            |
| 11,91  | 14,29      | 10,21    | 49,50 | 50    | W trakcie przygotowań                                |
| 28,57  | 30,00      | 24,49    | 79,49 | 79    | W trakcie przygotowań                                |
| 28,58  | 30,00      | 24,50    | 79,50 | 80    | Gotowy (F1; bez zaokrąglenia składowych 79,497 → 79) |

Asercje na `score` i `category`; komentarz przy wierszu 28,58 wskazuje `impl-review.md` F1 jako źródło.

#### 2. Niecałkowita liczba tygodni do startu

**File**: `src/lib/readiness.test.ts`

**Intent**: Sprawdzić oczekiwany poziom i skalowany próg, gdy do startu zostaje niepełna liczba tygodni. Regresja: zaokrąglanie tygodni do całości (np. `Math.floor`) zmienia progi.

**Contract**: Bieg 100 km za 83 dni (11,857 tyg.): poziom = 0,5 + (12 − 83/7)/10 × 0,5 ≈ 0,50714 (`toBeCloseTo`), próg najdłuższego treningu = 100 × 0,5 × 0,50714 = 25,36 km (po zaokrągleniu do 0,01). Wyliczenie w komentarzu.

#### 3. Regularność na progu 75%

**File**: `src/lib/readiness.test.ts`

**Intent**: Sprawdzić, że 9 z 12 tygodni z ≥ 3 treningami daje pełne 15 pkt i mocną stronę, a 8 z 12 — brak. Regresja: zmiana porównania `≥` na `>` lub mianownika tygodni.

**Contract**: Dwa przypadki: 9 bloków × 3 treningi → `regularity` `points` 15, w `strengths`; 8 bloków × 3 treningi (+ 1 trening w 9. bloku) → `actual` ≈ 66,67, w `gaps`.

### Success Criteria:

#### Automated Verification:

- Testy jednostkowe przechodzą: `npm test`
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Test F1 łapie regresję: po tymczasowym usunięciu zaokrąglenia punktów składowych w `src/lib/readiness.ts` przypadek 28,58 km pada (oczekiwane 80, otrzymane 79); zmiana wycofana

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 2.

---

## Phase 2: Scenariusz HTTP

### Overview

Nowy skrypt bez zależności, który na zbudowanej aplikacji z lokalnym Supabase dowodzi ryzyk #1 i #2.

### Changes Required:

#### 1. Skrypt scenariusza

**File**: `scripts/readiness-scenario.mjs`

**Intent**: Przejść drogę „zapis przez aplikację → wynik i lista” z wyrocznią z PRD i niezależnym od daty uruchomienia oczekiwanym wynikiem. Wzorzec techniczny (cookie jar, `fetch` z `redirect: "manual"`, `Origin`, formularz urlencoded, kroki z oczekiwaniami, `exit 1` przy błędzie) jak w `scripts/smoke.mjs`.

**Contract**:

- **Bezpiecznik (pierwsza instrukcja)**: `BASE_URL` (domyślnie `http://localhost:4321`) musi mieć hosta `localhost`, `127.0.0.1` albo `[::1]`; inaczej komunikat i `process.exit(2)` przed jakimkolwiek żądaniem.
- **Biegacz A** (signup + signin, unikalny e-mail na uruchomienie):
  - 28 treningów przykładu referencyjnego PRD w blokach 7-dniowych wstecz od „dziś” Warsaw (blok k, dzień j → data = dziś − 7k − j): blok 0: 30, 10, 5 km; bloki 1–3: 3 × 15 km; bloki 4–7: 3 × 10 km; bloki 8–11: 1 × 10 km; przewyższenie każdego = dystans × 20 m (→ 20 m/km).
  - 3 treningi z datą dziś − 84 (80 km, 5000 m) — poza oknem, wspólna data (remisy sortowania).
  - Bieg docelowy: 100 km, 4000 m, data dziś + 49.
- **Biegacz B** (osobny cookie jar): 4 treningi w oknie po 90 km / 3000 m, bez biegu.
- **Asercje** (po utworzeniu obu biegaczy, jako A):
  - `/target-race`: karta oceny z wynikiem 85 i kategorią „Gotowy” (wyrocznia: PRD przykład referencyjny; trening dziś − 84 i dane B nie wpływają).
  - `/workouts?page=1..N` dla N = 8 (31 treningów, 4 na stronę): zbiór id z linków edycji = zbiór 31 id dodanych przez A (id zebrane po zapisie z listy lub z porównania przed/po), brak duplikatów, brak id B; oznaczenie „Liczy się do oceny” dokładnie przy 28 treningach z okna, „Nie liczy się do oceny” przy 3 z dziś − 84.
  - Jako B: `/workouts` nie zawiera żadnego id A.
- Brak sprzątania danych (lokalny Supabase jest efemeryczny; unikalne e-maile).

#### 2. Polecenie npm

**File**: `package.json`

**Intent**: Uruchamianie scenariusza jak smoke.

**Contract**: skrypt `"scenario": "node scripts/readiness-scenario.mjs"`; poza `build:gated` (wymaga działającego serwera).

### Success Criteria:

#### Automated Verification:

- Bezpiecznik działa: `BASE_URL=https://runlog.rbaszko.workers.dev npm run scenario` kończy się kodem 2 bez wysłania żądania
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Scenariusz przechodzi lokalnie wg procedury z `context/foundation/lessons.md` („Local full smoke…”): lokalny Supabase, `.dev.vars` podmieniony przed buildem, preview na własnym wolnym porcie, `BASE_URL` na ten port
- Scenariusz łapie regresję #1: po tymczasowym podaniu regule daty przesuniętej o 7 dni na `/target-race` scenariusz pada; zmiana wycofana
- Scenariusz łapie regresję #2: po tymczasowym przesunięciu offsetu strony o 1 w `listWorkoutsPage` scenariusz pada (brakujące lub zdublowane id); zmiana wycofana

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 3.

---

## Phase 3: CI

### Overview

Scenariusz uruchamiany w jobie `smoke` przy każdym PR i pushu na `main`.

### Changes Required:

#### 1. Krok w workflow

**File**: `.github/workflows/ci.yml`

**Intent**: Uruchomić scenariusz na tym samym preview i lokalnym Supabase co smoke, żeby czerwony scenariusz blokował merge (ruleset wymaga `smoke`).

**Contract**: W jobie `smoke` po `npm run smoke` uruchomić `BASE_URL=http://localhost:4321 npm run scenario` w tym samym kroku co start preview (patrz „Critical Implementation Details”); nazwa kroku opisuje oba testy.

### Success Criteria:

#### Automated Verification:

- Job `smoke` w PR jest zielony i jego log zawiera przebieg scenariusza
- Job `ci` w PR jest zielony

#### Manual Verification:

- W logu joba `smoke` widać wszystkie kroki scenariusza z wynikiem PASS

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 4.

---

## Phase 4: Cookbook

### Overview

Uzupełnić §6 `context/foundation/test-plan.md` o wzorce dostarczone w tej fazie.

### Changes Required:

#### 1. Sekcje §6.1, §6.2, §6.6

**File**: `context/foundation/test-plan.md`

**Intent**: Następny autor testu wie, gdzie i jak dodać test reguły oraz scenariusz HTTP, bez czytania tego planu.

**Contract**: §6.1 — wzorzec granic reguły (wyrocznia z PRD + F1 w komentarzu, nigdy z `computeReadiness`), plik referencyjny `src/lib/readiness.test.ts`; §6.2 — wzorzec scenariusza HTTP (`scripts/readiness-scenario.mjs`, daty względem „dziś” Warsaw, wyrocznia z PRD, bezpiecznik localhost, uruchomienie lokalne wg lessons i w jobie `smoke`); §6.6 — 2–3 linie notatki z fazy (np. nieaktualne `plan.md:36` w archiwum, F1 jako źródło zaokrąglenia). Bez bloków kodu (zakaz w schemacie).

### Success Criteria:

#### Automated Verification:

- Format dokumentu poprawny: `npx prettier --check context/foundation/test-plan.md`

#### Manual Verification:

- §6.1 i §6.2 nie zawierają już „TBD — see §3 Phase 1”, a opisy wskazują istniejące pliki

---

## Testing Strategy

### Unit Tests:

- Granice kategorii 49/50 i 79/80 przez `computeReadiness`, w tym przypadek F1
- 83 dni do startu (niecałkowita liczba tygodni)
- Regularność 9/12 (próg) i 8/12

### Integration Tests:

- Scenariusz HTTP: przykład referencyjny PRD → 85 „Gotowy”; trening sprzed okna i drugi biegacz bez wpływu; komplet stron listy bez duplikatów; oznaczenia zgodne z oknem; izolacja list A/B

### Manual Testing Steps:

1. Uruchomić scenariusz lokalnie wg lessons.md i potwierdzić PASS
2. Trzy próby mutacji (F1, data na stronie oceny, offset stronicowania) — każda czerwona, każda wycofana
3. Sprawdzić log joba `smoke` w PR

## Performance Considerations

Scenariusz wysyła ok. 50 żądań (2 × signup/signin, 36 POST: 31 + 4 treningi i 1 bieg, 8 stron listy, ocena) — kilka sekund w CI; bez wpływu na czas joba w praktyce.

## Migration Notes

Nie dotyczy (bez zmian schematu i danych).

## References

- Research: `context/changes/testing-readiness-data-to-score/research.md`
- Plan testów: `context/foundation/test-plan.md` §2 (ryzyka #1–#3), §3 faza 1
- Wzorzec skryptu: `scripts/smoke.mjs`
- Decyzja F1: `context/archive/2026-11-25-readiness-score/reviews/impl-review.md:27-44`
- PRD przykład referencyjny: `context/foundation/prd.md:146-154`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Granice reguły (unit)

#### Automated

- [x] 1.1 Testy jednostkowe przechodzą: `npm test` — 25194c0
- [x] 1.2 Lint przechodzi: `npm run lint` — 25194c0

#### Manual

- [x] 1.3 Test F1 łapie regresję (usunięcie zaokrąglenia punktów → 28,58 km daje 79, test pada); zmiana wycofana — 25194c0

### Phase 2: Scenariusz HTTP

#### Automated

- [x] 2.1 Bezpiecznik działa: `BASE_URL=https://runlog.rbaszko.workers.dev npm run scenario` kończy się kodem 2 bez żądania — fbf9cf3
- [x] 2.2 Lint przechodzi: `npm run lint` — fbf9cf3

#### Manual

- [x] 2.3 Scenariusz przechodzi lokalnie wg procedury z lessons.md — fbf9cf3
- [x] 2.4 Scenariusz łapie regresję #1 (data przesunięta o 7 dni na `/target-race`); zmiana wycofana — fbf9cf3
- [x] 2.5 Scenariusz łapie regresję #2 (offset strony +1 w `listWorkoutsPage`); zmiana wycofana — fbf9cf3

### Phase 3: CI

#### Automated

- [x] 3.1 Job `smoke` w PR jest zielony i jego log zawiera przebieg scenariusza — 5a0f3a8
- [x] 3.2 Job `ci` w PR jest zielony — 5a0f3a8

#### Manual

- [x] 3.3 W logu joba `smoke` widać wszystkie kroki scenariusza z wynikiem PASS — 5a0f3a8

### Phase 4: Cookbook

#### Automated

- [x] 4.1 Format dokumentu poprawny: `npx prettier --check context/foundation/test-plan.md` — 0e41818

#### Manual

- [x] 4.2 §6.1 i §6.2 bez „TBD — see §3 Phase 1”, opisy wskazują istniejące pliki — 0e41818
