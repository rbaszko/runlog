# Ocena gotowości 0–100 z kategorią i uzasadnieniem (S-03): plan implementacji

## Overview

Biegacz, który wpisał bieg docelowy i treningi, widzi na `/target-race` punktową ocenę gotowości (0–100), kategorię i uzasadnienie (mocne strony, braki), a gdy danych jest za mało, biegu brak albo bieg już minął — odpowiedni komunikat. Reguła z PRD trafia do czystego modułu `src/lib/readiness.ts` z testami vitest wpiętymi w `build:gated`; obie strony biegu (`index.astro`, `edit.astro`) przechodzą przy okazji na tokeny, żeby UI tej części nie robić dwa razy.

## Current State Analysis

Na podstawie `context/changes/readiness-score/research.md`:

- Reguła, wagi, progi, kategorie i przykład referencyjny są w `context/foundation/prd.md:127-153`; kryteria akceptacji US-01 w `prd.md:64-75`. Przykład przeliczony: składowe 24,00 + 25,71 + 22,22 + 13,33 = 85,27 → 85.
- Dane: `Workout` (`workoutDate` ISO, `distanceKm`, `elevationGainM`) i `TargetRace` (`raceDate`, `distanceKm`, `elevationGainM`, `name`) w `src/types.ts:1-27`; jeden bieg na biegacza; `listWorkouts` (`src/lib/services/workouts.ts:31-44`) zwraca wszystkie treningi bez filtra dat; `getTargetRace` (`src/lib/services/target-race.ts:33-44`).
- `src/lib/dates.ts`: `APP_TIME_ZONE` Europe/Warsaw, `SCORING_WINDOW_DAYS = 84`, `todayInAppZone`, `addDays`, `daysBetween` (Date.UTC), `scoringWindowStart` (today − 83), `isCountedTowardScore` (okno domknięte). Brak helpera tygodni.
- Brak runnera testów (`package.json`), brak plików testów w `src/`. `build:gated` = `lint && lint:ui && astro check && astro build` (`package.json:8`).
- `/target-race/index.astro`: 25 literałów, gradientowy h1, ostrzeżenie „Data biegu minęła” w palecie amber (L68-72), `daysBetween` dla „dni do startu” (L30). `/target-race/edit.astro`: 7 literałów. Brak roli ostrzegawczej w `src/styles/global.css`. Brak plików `target-race` w `GUARDED_FILES` (`scripts/check-ui-literals.mjs:12-34`).
- Smoke (`scripts/smoke.mjs:112-136`): pusty stan zawiera „Nie masz jeszcze biegu docelowego”; strona pokazuje nazwę biegu i nie zawiera starej nazwy po zmianie; POST przekierowuje dokładnie na `/target-race`.

## Desired End State

- `computeReadiness(workouts, race, today)` w `src/lib/readiness.ts` zwraca jeden z wyników: `no-race`, `race-passed`, `insufficient-data`, `score` (wynik całkowity 0–100, kategoria, 4 składowe z procentem progu i punktami, listy mocnych stron i braków). Testy vitest pokrywają przykład referencyjny (= 85, „Gotowy”, wszystkie 4 składowe to braki) i edge case'y; `npm test` jest częścią `build:gated`.
- `/target-race` pokazuje pod kartą biegu sekcję „Gotowość do: <nazwa>” z wynikiem, kategorią (Badge), mocnymi stronami i brakami, albo komunikat odpowiedni do stanu; pusty stan (brak biegu) zachęca do wpisania biegu.
- `index.astro` i `edit.astro` bez literałów, w `GUARDED_FILES`; ostrzeżenie „Data biegu minęła” na nowej roli `--warning`.
- `/dev/ui` pokazuje sekcję oceny we wszystkich stanach; smoke ma krok oceny; `CLAUDE.md` wskazuje moduł reguły i komendę testów.

### Decyzje (ustalone w planowaniu)

- **Tydzień:** 12 bloków po 7 dni wstecz od dnia oceny; blok k (k = 0…11) = [today − 7k − 6, today − 7k]. Razem dokładnie okno 84 dni z S-01.
- **Bieg płaski:** D+/km biegu < 5 m/km → składowa przewyższenia = 100%.
- **Minimum danych:** co najmniej 4 z 12 bloków ma ≥ 1 trening; inaczej `insufficient-data`.
- **D+/km treningów:** suma przewyższeń w oknie / suma dystansów w oknie; przy 0 km = 0 m/km.
- **Bieg po dacie** (`raceDate < today`): komunikat zamiast wyniku. Bieg dziś liczy się normalnie (oczekiwany poziom 100%).
- **Kolejność stanów:** brak biegu → bieg minął → za mało danych → wynik.
- **Oczekiwany poziom:** tygodnie do startu = `daysBetween(today, raceDate) / 7` (ciągłe); ≥ 12 → 50%, ≤ 2 → 100%, pomiędzy liniowo; skaluje progi składowych 1–3.
- **Najmocniejsze tygodnie:** 4 bloki o największym dystansie (bloki zerowe też, gdy brak mocniejszych); średnia z nich.
- **Regularność:** liczba bloków z ≥ 3 treningami / 12 (mianownik zawsze 12); próg 75% bez skalowania.
- **Zaokrąglenie:** tylko wynik końcowy (`Math.round` sumy niezaokrąglonych składowych).
- **Runner:** vitest jako devDependency, `npm test` w `build:gated`.
- **Miejsce:** `/target-race`; obie strony biegu na tokeny w tej zmianie.

## What We're NOT Doing

- Zapisywania ocen w bazie ani historii/porównania ocen (PRD: bez porównania z wcześniejszymi ocenami).
- Osobnej trasy `/readiness` ani zmian w `PROTECTED_ROUTES`/Topbarze.
- Edycji/usuwania treningów (S-04) i powrotu po logowaniu (S-05).
- Zmian w schemacie bazy, migracji i API.
- Porad treningowych w uzasadnieniu (PRD Non-Goals) — tylko nazwy składowych i liczby.
- Zmian w `TargetRaceForm.tsx` (już na tokenach).

## Implementation Approach

Najpierw środowisko testów (faza 1), potem logika z testami bez UI (faza 2) — wtedy reguła jest sprawdzona, zanim powstanie widok. Faza 3 przepina istniejące strony biegu na tokeny bez zmiany zachowania (smoke chroni teksty). Faza 4 dokłada sekcję oceny na już czystej stronie, stany w kitchen sink, smoke i regułę.

## Critical Implementation Details

- **Fixture przykładu referencyjnego** musi dać dokładnie wejścia z PRD: bieg 100 km, 4000 m, `raceDate = today + 49`; najdłuższy trening 30 km; średnia 4 najmocniejszych bloków 45 km; suma D+ / suma km w oknie = 20 m/km; dokładnie 8 bloków z ≥ 3 treningami; ≥ 4 bloki z treningiem. Oczekiwany wynik 85, kategoria „Gotowy”, wszystkie 4 składowe w brakach.
- **Granica kategorii:** 49 → „Niegotowy”, 50 → „W trakcie przygotowań”, 79 → „W trakcie przygotowań”, 80 → „Gotowy” (na wyniku po zaokrągleniu).
- **Vitest i Astro:** konfiguracja przez `getViteConfig` z `astro/config` (alias `@/*`), środowisko `node`; testy tylko dla modułów czystych (`src/lib/**`), bez komponentów Astro.
- **Smoke:** teksty „Nie masz jeszcze biegu docelowego”, nazwa biegu i brak starej nazwy muszą przetrwać fazy 3–4. Sekcja oceny nie może powtarzać starej nazwy biegu.

## Faza 1: Środowisko testów

### Overview

Runner testów w repo i w bramce deployu; pierwsze testy istniejących helperów dat.

### Changes Required:

#### 1. Zależność i skrypty

**File**: `package.json`, `vitest.config.ts` (nowy)

**Intent**: Testy jednostkowe uruchamiane lokalnie i blokujące deploy (lekcja: `build:gated` jedyna bramka).

**Contract**: devDependency `vitest` zgodna z wersją Vite używaną przez Astro; skrypt `test` = `vitest run`; `build:gated` = `npm run lint && npm run lint:ui && npm test && astro check && astro build`. `vitest.config.ts` przez `getViteConfig`, `test.include: ["src/**/*.test.ts"]`, `environment: "node"`.

#### 2. Testy dat

**File**: `src/lib/dates.test.ts` (nowy)

**Intent**: Zabezpieczyć kontrakt okna współdzielony przez S-01 i S-03.

**Contract**: `isCountedTowardScore` dla today, today − 83 (true), today − 84 i today + 1 (false); `daysBetween` przez zmianę czasu (marzec/październik); `todayInAppZone` na granicy doby UTC/Warszawa (np. 23:30 UTC).

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi i raportuje testy z `src/lib/dates.test.ts`
- `npm run build:gated` uruchamia `npm test` i przechodzi
- Celowe zepsucie `isCountedTowardScore` (np. `<` zamiast `<=`) daje czerwony test (break-check)

#### Manual Verification:

- Brak (faza bez zmian widocznych dla użytkownika)

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na potwierdzenie przed kolejną fazą.

---

## Faza 2: Reguła oceny

### Overview

Czysty, deterministyczny moduł oceny z testami opartymi o PRD.

### Changes Required:

#### 1. Bloki tygodni

**File**: `src/lib/dates.ts`

**Intent**: Jedno źródło prawdy dla podziału okna na tygodnie.

**Contract**: `scoringWeekIndex(workoutDate, today): number | null` — 0…11 dla dat w oknie (blok 0 = ostatnie 7 dni), `null` poza oknem; stała `SCORING_WEEKS = 12`.

#### 2. Moduł oceny

**File**: `src/lib/readiness.ts` (nowy), typy w `src/types.ts`

**Intent**: Reguła z PRD jako czysta funkcja bez Supabase, testowalna i powtarzalna.

**Contract**: `computeReadiness(workouts: Workout[], race: TargetRace | null, today: string): Readiness`, gdzie `Readiness` = `{ kind: "no-race" } | { kind: "race-passed" } | { kind: "insufficient-data", weeksWithWorkouts: number } | { kind: "score", score: number, category: "Niegotowy" | "W trakcie przygotowań" | "Gotowy", expectedLevel: number, components: ReadinessComponent[], strengths: ReadinessComponentKey[], gaps: ReadinessComponentKey[] }`; `ReadinessComponent` = `{ key: "longestRun" | "weeklyVolume" | "elevation" | "regularity", label: string, points: number, maxPoints: number, ratio: number /* 0–1, względem progu */, actual: number, threshold: number }`. Treningi spoza okna są ignorowane. Polskie etykiety składowych w module (jedno źródło dla UI).

#### 3. Testy reguły

**File**: `src/lib/readiness.test.ts` (nowy)

**Intent**: Kryteria akceptacji US-01 jako testy.

**Contract**: przypadki:

- przykład referencyjny → 85, „Gotowy”, 4 braki, 0 mocnych stron;
- powtarzalność (dwa wywołania, ta sama odpowiedź; kolejność treningów bez wpływu);
- trening z today − 84 nie zmienia wyniku;
- bieg płaski (D+/km < 5, także 0 m) → przewyższenie 25/25;
- 3 bloki z treningiem → `insufficient-data`, 4 bloki → `score`;
- brak biegu → `no-race`; `raceDate = today − 1` → `race-passed`; `raceDate = today` → `score` z poziomem 100%;
- oczekiwany poziom: 12 i 20 tygodni → 50%, 7 → 75%, 2 i 1 → 100%;
- granice kategorii 49/50/79/80 (przez fixture albo eksportowaną funkcję kategorii);
- składowa ≥ 100% progu ląduje w mocnych stronach, punkty nie przekraczają maksimum.

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi; `readiness.test.ts` zawiera test przykładu referencyjnego (= 85)
- Celowe zepsucie reguły (np. brak skalowania progu oczekiwanym poziomem) daje czerwony test (break-check)
- `npm run build:gated` przechodzi

#### Manual Verification:

- Przegląd przypadków testowych względem kryteriów akceptacji US-01

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na potwierdzenie przed kolejną fazą.

---

## Faza 3: /target-race na tokenach

### Overview

Obie strony biegu na tokenach i komponentach, bez zmiany zachowania i tekstów chronionych smoke.

### Changes Required:

#### 1. Rola ostrzegawcza

**File**: `src/styles/global.css`, `context/changes/readiness-score/tokens.md` (nowy)

**Intent**: Ostrzeżenie „Data biegu minęła” bez palety amber.

**Contract**: role `--warning` i `--warning-foreground` w `:root` i `.dark`, opublikowane w `@theme inline` jako `--color-warning*` przez `var()`; wartości i źródło (Tailwind amber) w `tokens.md`. Opcjonalnie wariant `warning` w `badge.tsx`, jeśli ostrzeżenie będzie Badge.

#### 2. Strona biegu

**File**: `src/pages/target-race/index.astro`

**Intent**: Karta biegu i pusty stan jak `/workouts` (zarzut: brakujące tokeny).

**Contract**: h1 `text-foreground`; pusty stan i karta na `Card`; link „Wpisz bieg docelowy” / „Zmień” przez `buttonVariants()`; „dni do startu” jako `Badge`; ostrzeżenie na roli `warning`; etykiety `dt` `text-muted-foreground`. Teksty bez zmian (smoke).

#### 3. Formularz biegu

**File**: `src/pages/target-race/edit.astro`

**Intent**: Strona formularza spójna z `/workouts/new`.

**Contract**: `Card` zamiast skopiowanej karty, h1 `text-foreground`, linki „Anuluj”/„Wróć” `text-link hover:text-foreground`.

#### 4. Strażnik

**File**: `scripts/check-ui-literals.mjs`

**Contract**: `GUARDED_FILES` + `src/pages/target-race/index.astro`, `src/pages/target-race/edit.astro` (23 pliki).

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` kończy się kodem 0 i zgłasza 23 pilnowane pliki
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi (procedura z `lessons.md`)

#### Manual Verification:

- `/target-race` (pusty stan, karta, bieg po dacie) i `/target-race/edit` wyglądają spójnie z `/workouts`, desktop i 375 px

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na potwierdzenie przed kolejną fazą.

---

## Faza 4: Ocena na stronie i stany

### Overview

Sekcja oceny na `/target-race`, wszystkie stany w kitchen sink, smoke, reguła i zrzuty.

### Changes Required:

#### 1. Sekcja oceny

**File**: `src/components/target-race/ReadinessCard.astro` (nowy), `src/pages/target-race/index.astro`

**Intent**: Biegacz widzi wynik z uzasadnieniem albo komunikat, w przepływie po wpisaniu biegu (FR-009, US-01).

**Contract**: strona ładuje `listWorkouts` obok `getTargetRace` i woła `computeReadiness(workouts, race, today)`; błąd ładowania treningów → ogólny komunikat (jak `/workouts`), bez wyniku. `ReadinessCard` przyjmuje `Readiness` i nazwę biegu: nagłówek „Gotowość do: <nazwa>” (bez nazwy, gdy `name` puste — wtedy „Gotowość do biegu”), wynik „85/100”, kategoria jako `Badge` (`success` dla „Gotowy”, inne warianty dla pozostałych), listy „Mocne strony” i „Braki” z nazwą składowej i wartością vs próg (np. „Najdłuższy trening: 30 km z 37,5 km”). Komunikaty: `insufficient-data` („Za mało danych: treningi z N z 4 wymaganych tygodni. Dodaj treningi, aby zobaczyć ocenę.” + link do `/workouts/new`), `race-passed` („Bieg już się odbył — wpisz nowy bieg docelowy, aby zobaczyć ocenę.”). Stan `no-race` obsługuje istniejący pusty stan (tekst smoke bez zmian), z dopiskiem o ocenie gotowości. Tekst kategorii nie polega tylko na kolorze.

#### 2. Kitchen sink

**File**: `src/pages/dev/ui.astro` (i ewentualnie `src/components/dev/KitchenSink.tsx`)

**Intent**: Wszystkie stany oceny widoczne naraz do zrzutów i review.

**Contract**: sekcja „Ocena gotowości” z próbkami: wynik „Gotowy” (przykład referencyjny), „W trakcie przygotowań” z mocną stroną, „Niegotowy”, `insufficient-data`, `race-passed`, błąd ładowania. Stany 7-state: default/hover/focus (linki), error (błąd ładowania), empty (`insufficient-data`, `no-race`), loading N/A (SSR, brak stanu ładowania), disabled N/A (brak kontrolek).

#### 3. Strażnicy i reguła

**File**: `scripts/check-ui-literals.mjs`, `scripts/smoke.mjs`, `CLAUDE.md`

**Intent**: Następny agent i deploy pilnują oceny.

**Contract**: `GUARDED_FILES` + `src/components/target-race/ReadinessCard.astro` (24); w pełnym smoke po kroku „target race page shows the race” nowy krok „target race shows readiness section” — `200`, `bodyIncludes: "Gotowość do"` (przy jednym treningu w smoke stan to `insufficient-data`, więc dodatkowo `bodyIncludes: "Za mało danych"`); `CLAUDE.md`: reguła oceny tylko w `src/lib/readiness.ts` (czysta funkcja, testy `npm test`, przykład PRD = 85 musi przechodzić), testy dla modułów `src/lib/**` jako `*.test.ts`.

#### 4. Zrzuty

**File**: `context/changes/readiness-score/screenshots/`

**Contract**: `/target-race` z wynikiem (desktop + 375 px), `insufficient-data`, `race-passed`, `/dev/ui` sekcja oceny, `/target-race/edit`.

### Success Criteria:

#### Automated Verification:

- `npm test` i `npm run build:gated` przechodzą
- `npm run lint:ui` zgłasza 24 pilnowane pliki
- Lokalny pełny smoke przechodzi, w tym „target race shows readiness section”
- `CLAUDE.md` zawiera regułę o `src/lib/readiness.ts` i `npm test`
- Zrzuty zapisane w `context/changes/readiness-score/screenshots/`

#### Manual Verification:

- Lokalnie z danymi przykładu referencyjnego (treningi + bieg 100 km / 4000 m za 49 dni) strona pokazuje 85 i „Gotowy”, wszystkie 4 składowe w brakach
- Po dodaniu treningu ocena się zmienia (odświeżenie `/target-race`)
- Ocena pojawia się bez zauważalnego opóźnienia (< 1 s)
- Zrzuty i reguła przejrzane

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- `src/lib/dates.test.ts`: granice okna, zmiana czasu, granica doby.
- `src/lib/readiness.test.ts`: przypadki z fazy 2 (przykład = 85, edge case'y, stany).

### Integration Tests:

- Lokalny pełny smoke (procedura z `lessons.md`) z nowym krokiem oceny; po deployu `SMOKE_MODE=readonly` na produkcji (oceny nie dotyka — wymaga logowania).

### Manual Testing Steps:

1. Lokalnie: konto, bieg 100 km / 4000 m za 49 dni, treningi odtwarzające przykład → 85 „Gotowy”.
2. Konto z treningami z 2 tygodni → komunikat o za małej ilości danych.
3. Bieg z datą w przeszłości (przez zmianę daty w bazie lokalnej) → komunikat „Bieg już się odbył”.
4. 375 px: sekcja oceny czytelna.

## Performance Considerations

Obliczenie w pamięci na treningach z 84 dni; przy skali `small` pomijalne. `listWorkouts` i `getTargetRace` ładowane równolegle (`Promise.all`). Bez cache.

## Migration Notes

Nie dotyczy (brak zmian w bazie).

## References

- Research: `context/changes/readiness-score/research.md`
- PRD: `context/foundation/prd.md:57-75,127-153`
- Roadmap S-03: `context/foundation/roadmap.md:113-125`
- Okno 84 dni: `context/archive/2026-11-23-log-workouts/plan-brief.md:22`
- Kontrakt UI: `CLAUDE.md` `## UI`; poprzednie zmiany UI w `context/archive/*-ui-*`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Środowisko testów

#### Automated

- [x] 1.1 `npm test` przechodzi i raportuje testy z `src/lib/dates.test.ts` — 96a8987
- [x] 1.2 `npm run build:gated` uruchamia `npm test` i przechodzi — 96a8987
- [x] 1.3 Celowe zepsucie `isCountedTowardScore` daje czerwony test (break-check) — 96a8987

#### Manual

- [x] 1.4 Brak zmian widocznych dla użytkownika — potwierdzenie przejścia dalej — 96a8987

### Phase 2: Reguła oceny

#### Automated

- [x] 2.1 `npm test` przechodzi; `readiness.test.ts` zawiera test przykładu referencyjnego (= 85) — 05e2fda
- [x] 2.2 Celowe zepsucie reguły daje czerwony test (break-check) — 05e2fda
- [x] 2.3 `npm run build:gated` przechodzi — 05e2fda

#### Manual

- [x] 2.4 Przegląd przypadków testowych względem kryteriów akceptacji US-01 — 05e2fda

### Phase 3: /target-race na tokenach

#### Automated

- [x] 3.1 `npm run lint:ui` kończy się kodem 0 i zgłasza 23 pilnowane pliki — ccaa9dd
- [x] 3.2 `npm run build:gated` przechodzi — ccaa9dd
- [x] 3.3 Lokalny pełny smoke przechodzi — ccaa9dd

#### Manual

- [x] 3.4 `/target-race` i `/target-race/edit` spójne z `/workouts`, desktop i 375 px — ccaa9dd

### Phase 4: Ocena na stronie i stany

#### Automated

- [x] 4.1 `npm test` i `npm run build:gated` przechodzą — 460506d
- [x] 4.2 `npm run lint:ui` zgłasza 24 pilnowane pliki — 460506d
- [x] 4.3 Lokalny pełny smoke przechodzi, w tym „target race shows readiness section” — 460506d
- [x] 4.4 `CLAUDE.md` zawiera regułę o `src/lib/readiness.ts` i `npm test` — 460506d
- [x] 4.5 Zrzuty zapisane w `context/changes/readiness-score/screenshots/` — 460506d

#### Manual

- [x] 4.6 Dane przykładu referencyjnego pokazują 85 i „Gotowy”, 4 braki — 460506d
- [x] 4.7 Po dodaniu treningu ocena się zmienia — 460506d
- [x] 4.8 Ocena pojawia się bez zauważalnego opóźnienia (< 1 s) — 460506d
- [x] 4.9 Zrzuty i reguła przejrzane — 460506d
