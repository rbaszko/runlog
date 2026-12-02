---
date: 2026-12-02T13:31:19Z
researcher: radoslaw.baszko (z agentem Claude Code)
git_commit: d95706d
branch: main
repository: rbaszko/runlog
topic: "Faza 1 planu testów: ocena gotowości od danych w bazie do wyniku (ryzyka #1, #2, #3)"
tags: [research, testing, readiness, workouts, pagination, test-plan]
status: complete
last_updated: 2026-12-02
last_updated_by: radoslaw.baszko (z agentem Claude Code)
---

# Research: Faza 1 planu testów — ocena gotowości od danych do wyniku

**Date**: 2026-12-02T13:31:19Z
**Researcher**: radoslaw.baszko (z agentem Claude Code)
**Git Commit**: d95706d
**Branch**: main
**Repository**: rbaszko/runlog

## Research Question

Ugruntować w kodzie ryzyka #1, #2, #3 z `context/foundation/test-plan.md` §2: gdzie naprawdę może pęknąć ścieżka „dane w bazie → wynik na stronie”, czy lista i ocena dzielą definicję okna, które granice reguły z PRD są już pokryte testami, jaka jest najtańsza warstwa testu i czy wskazówki z planu (Risk Response Guidance) wymagają korekty.

## Summary

1. **Ryzyko #1 (dane → wynik) jest realne, ale wąskie.** Strona `/target-race` przekazuje regule wprost wynik `listWorkouts` i `todayInAppZone()` (`src/pages/target-race/index.astro:18,30-37`). Między bazą a regułą są tylko: filtr `user_id` + RLS, mapowanie wierszy (w tym `numeric` → `number`) i wybór „dziś”. Żaden test nie przechodzi tej ścieżki z wynikiem liczbowym: smoke sprawdza na `/target-race` jedynie komunikat „Za mało danych” przy jednym treningu (`scripts/smoke.mjs:252-261`), a testy jednostkowe reguły podają gotowe obiekty `Workout` (`src/lib/readiness.test.ts:9-19`).
2. **Ryzyko #2 (lista vs ocena) jest w połowie zamknięte konstrukcyjnie.** Oznaczenie na liście i okno oceny używają tej samej funkcji `isCountedTowardScore` (lista: `src/pages/workouts/index.astro:76`; reguła przez `scoringWeekIndex`: `src/lib/dates.ts:56-58`) i tego samego „dziś” (`todayInAppZone`). Niepokryta zostaje druga połowa: czy strony listy razem dają wszystkie treningi bez duplikatów. Kolejność `workout_date desc, created_at desc, id desc` (`src/lib/services/workouts.ts:94-97`) jest całkowita, więc w spoczynku duplikaty nie powinny wystąpić — ale żaden test nie przechodzi więcej niż jednej strony z danymi (smoke ma jeden trening, `scripts/smoke.mjs:169-179`).
3. **Ryzyko #3 (granice reguły) jest w większości już pokryte jednostkowo.** `src/lib/readiness.test.ts` ma 24 przypadki, w tym przykład referencyjny z PRD (85, „Gotowy”), granicę okna dziś−83/dziś−84, trening z jutra, 3 vs 4 tygodnie danych, bieg płaski (0 m, < 5 m/km, = 5 m/km), bieg wczoraj/dziś, `expectedLevel` dla 20/12/7/2/1/0 tygodni i progi kategorii 49/50/79/80. Luki są wąskie (sekcja „Ryzyko #3”).
4. **Korekty do planu testów:** (a) w #1 przypadek „trening z jutra” jest nieosiągalny przez produkt (walidacja serwera, `src/lib/validation/workout.ts:91`) i już pokryty jednostkowo — do usunięcia z testu integracyjnego; (b) #3 ma niższe prawdopodobieństwo niż zakładał plan; (c) najtańszą warstwą dla #1 i #2 nie jest Vitest z klientem Supabase, tylko scenariusz HTTP przeciw zbudowanej aplikacji z lokalnym Supabase — tę infrastrukturę CI już ma (job `smoke`).

## Detailed Findings

### Ryzyko #1 — ścieżka „dane w bazie → wynik na stronie”

- **Wejście reguły na stronie**: `const today = todayInAppZone();` (`src/pages/target-race/index.astro:18`), równoległe `getTargetRace` + `listWorkouts` (`:30-33`), potem `computeReadiness(workoutsResult.value, race, today)` (`:37`). Nie ma pośredniej transformacji danych w stronie.
- **Pobieranie treningów**: `listWorkouts` filtruje `.eq("user_id", userId)` i sortuje malejąco po dacie (`src/lib/services/workouts.ts:34-48`); nie filtruje okna 84 dni ani nie stronicuje — pobiera wszystkie treningi biegacza, a okno stosuje dopiero reguła.
- **Limit wierszy PostgREST**: `max_rows = 1000` (`supabase/config.toml:18`). Przy sortowaniu malejącym po dacie obcięcie odcina najstarsze treningi, więc okno 84 dni jest kompletne, dopóki biegacz ma mniej niż 1000 treningów z datą w oknie. Wniosek: nie jest to praktyczne źródło złego wyniku; nie wymaga testu.
- **Mapowanie**: `distanceKm: Number(row.distance_km)` — `numeric` z PostgREST może przyjść jako string (`src/lib/services/workouts.ts:24-27`); analogicznie bieg (`src/lib/services/target-race.ts:24-25`). To jedyne miejsce, gdzie błąd typu (np. konkatenacja stringów w sumie dystansu) zmieniłby wynik bez wyjątku. Testy jednostkowe go nie przechodzą.
- **„Dziś”**: jedna funkcja `todayInAppZone` (Europe/Warsaw, `src/lib/dates.ts:4,17-21`) używana przez stronę oceny, listę i walidację tras (`src/pages/api/workouts.ts:31`, `src/pages/api/workouts/[id].ts:50`). Funkcja ma 3 testy granicy doby (`src/lib/dates.test.ts:44-54`).
- **Cudzy trening**: RLS select tylko własnych wierszy (`supabase/migrations/20261123133226_create_workouts.sql:28`) + jawny filtr `user_id`. Smoke sprawdza izolację na liście i w biegu docelowym (`scripts/smoke.mjs:296-305`), ale nie wpływ na wynik oceny.
- **Trening z jutra**: serwer odrzuca datę `> today` (`src/lib/validation/workout.ts:91`), baza ma tylko `check (workout_date >= date '2000-01-01')` (`supabase/migrations/20261123133226_create_workouts.sql:12`). Taki wiersz może powstać wyłącznie przez bezpośredni zapis w bazie; reguła go pomija (`src/lib/dates.ts:46,57`), co pokrywa test `src/lib/readiness.test.ts:127-131`.
- **Render**: `ReadinessCard` wyświetla `readiness.score`, `/100` i kategorię w `Badge` (`src/components/target-race/ReadinessCard.astro:51-55`) — to tekst, który scenariusz HTTP może sprawdzić.

**Wskazówka z planu — weryfikacja**: „prove … page shows the score hand-computed from PRD” — **potwierdzona**; najlepsza wyrocznia to przykład referencyjny z PRD (`context/foundation/prd.md:146-154`: 85, „Gotowy”), bo jest niezależny od kodu. „Must challenge: the rule has unit tests, so the page score is right” — **potwierdzona**, ścieżka danych nie ma testu z wynikiem. „Trening z jutra” — **do skorygowania** (patrz Summary 4a). Cheapest layer: **scenariusz HTTP** (szczegóły w „Architecture Insights”).

### Ryzyko #2 — lista vs ocena, stronicowanie

- **Wspólna definicja okna**: lista: `counted={isCountedTowardScore(workout.workoutDate, today)}` (`src/pages/workouts/index.astro:76`); reguła: `scoringWeekIndex` zwraca `null` dokładnie wtedy, gdy `!isCountedTowardScore(...)` (`src/lib/dates.ts:56-58`), a `computeReadiness` pomija `null` (`src/lib/readiness.ts:109-110`). Dla tego samego `today` zbiór oznaczony na liście = zbiór liczony w ocenie (na tej ścieżce kodu). Założenie „lista i ocena dzielą jedną definicję” jest więc **prawdziwe dziś**; test powinien pilnować, żeby takie zostało (regresja: ktoś zmieni jedno z wywołań).
- **Oznaczenie w HTML**: „Liczy się do oceny” (badge) albo `sr-only` „Nie liczy się do oceny” (`src/components/workouts/WorkoutListItem.astro:24-28`) — oba teksty są w HTML i dają się sprawdzić bez przeglądarki.
- **Stronicowanie**: `WORKOUTS_PAGE_SIZE = 4` (`src/lib/pagination.ts:6`); `listWorkoutsPage` liczy `count`, przycina stronę, pobiera `range` z kolejnością `workout_date desc, created_at desc, id desc` (`src/lib/services/workouts.ts:67-108`). Kolejność jest całkowita (ostatni klucz `id`), więc przy niezmienionych danych strony są rozłączne. Przy dodaniu/usunięciu treningu między wczytaniami stron offsetowe stronicowanie przesuwa pozycje — to cecha projektu, nie defekt do testowania.
- **Istniejące testy**: `src/lib/pagination.test.ts` (12 przypadków) pokrywa czyste funkcje (`parsePageParam`, `pageCount`, `clampPage`, adresy); żaden test nie sprawdza zapytania z `range` ani sumy stron.

**Wskazówka z planu — weryfikacja**: „challenge: list and score share one window definition” — założenie jest prawdziwe w kodzie; test ma je **utrwalić**, nie obalić. „Avoid testing only page 1” — potwierdzona; scenariusz musi mieć > 4 treningi, w tym kilka z tą samą datą (remisy w sortowaniu) i trening po obu stronach granicy okna.

### Ryzyko #3 — granice reguły

Pokrycie w `src/lib/readiness.test.ts` (wyrocznie z PRD lub ręcznego wyliczenia):

| Granica z planu testów                                       | Stan                           | Dowód                                    |
| ------------------------------------------------------------ | ------------------------------ | ---------------------------------------- |
| przykład referencyjny 85 „Gotowy”                            | pokryte                        | `:58-90`                                 |
| dokładnie 4 tygodnie danych (3 → brak, 4 → wynik)            | pokryte                        | `:154-166`                               |
| granica 12 tygodni ±1 dzień (dziś−83 liczy się, dziś−84 nie) | pokryte                        | `:100-111`; `src/lib/dates.test.ts:4-24` |
| trening z jutra                                              | pokryte                        | `:127-131`                               |
| bieg płaski (0 m, 42 km/200 m, 40 km/200 m = 5 m/km)         | pokryte                        | `:180-196`                               |
| tapering < 2 tyg. (`expectedLevel` 2/1/0 → 100%)             | pokryte (wejścia całkowite)    | `:230-241`                               |
| miniona data biegu (wczoraj → `race-passed`), bieg dziś      | pokryte                        | `:143-152`                               |
| progi kategorii 49/50/79/80                                  | pokryte na `readinessCategory` | `:243-254`                               |

Luki (nie pokryte przez żaden z 24 przypadków):

- **Wynik na granicy kategorii przez całą regułę**: progi są testowane tylko na `readinessCategory(score)`; brak przypadku, w którym `computeReadiness` zwraca 49/50 lub 79/80. Ma to znaczenie, bo reguła zaokrągla dwukrotnie: składowe do 0,01, potem sumę do całości (`src/lib/readiness.ts:67-69,89,149`).
- **Niecałkowita liczba tygodni do startu**: reguła liczy `expectedLevel(daysToRace / 7)` (`src/lib/readiness.ts:123`), a testy podają tylko całkowite tygodnie; np. 83 dni (11,857 tyg.) daje poziom wyliczalny ręcznie z PRD, ale nie jest sprawdzony.
- **Regularność dokładnie 75%** (9 z 12 tygodni z ≥ 3 treningami → 100%, mocna strona): brak przypadku.

### Historyczne twierdzenie o zaokrągleniu

- `context/archive/2026-11-25-readiness-score/plan.md:36` i `plan-brief.md:29`: „Zaokrąglenie: tylko wynik końcowy (`Math.round` sumy niezaokrąglonych składowych)” — **sprzeczne z obecnym kodem**. Zmianę zatwierdzono po implementacji: impl-review F1, „Decision: FIXED (Fix A) — round2: progi, wartości i punkty do 0,01 przed porównaniem i sumą” (`context/archive/2026-11-25-readiness-score/reviews/impl-review.md:27-44`). Kod: `src/lib/readiness.ts:62-69,78-79,89,149`.
- Ta sama sekcja planu, `plan.md:56` (progi kategorii „na wyniku po zaokrągleniu”) — **zgodna** z kodem (`src/lib/readiness.ts:149,154`).
- Wniosek dla wyroczni testów: oczekiwany wynik przy granicach liczyć według PRD **plus** decyzji F1 (zaokrąglenie składowych do 0,01 przed sumą), nie według `plan.md:36`.

## Code References

- `src/pages/target-race/index.astro:18,30-37` — „dziś”, pobranie biegu i treningów, wywołanie reguły
- `src/lib/services/workouts.ts:21-31` — mapowanie wiersza (`numeric` → `number`)
- `src/lib/services/workouts.ts:34-48` — `listWorkouts`: wszystkie treningi biegacza, bez okna
- `src/lib/services/workouts.ts:67-108` — `listWorkoutsPage`: count → clamp → range, kolejność całkowita
- `src/lib/dates.ts:44-58` — `isCountedTowardScore`, `scoringWeekIndex` (wspólna definicja okna)
- `src/lib/readiness.ts:96-160` — `computeReadiness`; `:67-69,89,149` — dwustopniowe zaokrąglenie
- `src/pages/workouts/index.astro:20,76` — „dziś” i oznaczenie „liczy się do oceny”
- `src/components/workouts/WorkoutListItem.astro:24-28` — teksty oznaczenia w HTML
- `src/components/target-race/ReadinessCard.astro:51-55` — render wyniku i kategorii
- `src/lib/validation/workout.ts:91` — odrzucenie daty z przyszłości
- `supabase/config.toml:18` — `max_rows = 1000`; `:209` — `enable_confirmations = false` (lokalnie konto działa od razu)
- `scripts/smoke.mjs:34-37,124-305` — helpery dat (Warsaw), scenariusz z jednym treningiem, drugi biegacz
- `src/lib/readiness.test.ts` — 24 przypadki reguły; `src/lib/dates.test.ts` — 11; `src/lib/pagination.test.ts` — 12
- `vitest.config.ts` — tylko `src/**/*.test.ts`, środowisko `node`, bez Supabase

## Architecture Insights

- **Warstwy, które już istnieją**: Vitest dla czystych modułów (bez Supabase, `vitest.config.ts`), HTTP smoke bez zależności przeciw `npm run preview` z lokalnym Supabase, uruchamiany w CI (job `smoke`, `.github/workflows/ci.yml`). Lokalny auth ma wyłączone potwierdzanie e-maila (`supabase/config.toml:209`), więc scenariusz może założyć konto i od razu się zalogować — smoke już to robi (`scripts/smoke.mjs:124-145`).
- **Najtańsza warstwa dla #1 i #2**: scenariusz HTTP w tej samej infrastrukturze (zbudowana aplikacja + lokalny Supabase): założyć biegacza, dodać treningi przez `POST /api/workouts` z datami względem „dziś” Warsaw, ustawić bieg przez `POST /api/target-race`, potem sprawdzić HTML `/target-race` (wynik i kategoria) oraz kolejne strony `/workouts?page=N` (identyfikatory z linków edycji i oznaczenia). Wyrocznia: przykład referencyjny PRD przesunięty względem „dziś” (bieg za 49 dni, treningi w blokach 0–11) — wynik 85 nie zależy od daty uruchomienia. Alternatywa (Vitest z prawdziwym klientem Supabase) wymagałaby nowej konfiguracji środowiska, sesji i sekretów — wyższy koszt bez dodatkowego sygnału dla tych ryzyk.
- **Najtańsza warstwa dla #3**: unit w `src/lib/readiness.test.ts`, wyrocznia z PRD + decyzja F1.
- **Ograniczenie**: scenariusz HTTP zapisuje dane, więc podlega zasadzie z `context/foundation/lessons.md` („Never run the full smoke test against production”); plan musi go uruchamiać wyłącznie lokalnie/w CI (ryzyko #5, faza 4 planu testów).
- **Koszt czasu**: przykład referencyjny wymaga 31 treningów (`src/lib/readiness.test.ts:48-56`) → 31 żądań POST w scenariuszu; to akceptowalne dla CI, ale warto rozważyć osobny skrypt zamiast dalszego wydłużania `scripts/smoke.mjs` (20 commitów w 30 dniach — najczęściej zmieniany plik w skanie hot-spotów).

## Historical Context (from prior changes)

- `context/archive/2026-11-25-readiness-score/plan.md:25-56` — decyzje reguły: tydzień = 7-dniowe bloki wstecz od dnia oceny, bieg płaski < 5 m/km, progi kategorii na wyniku po zaokrągleniu; zaokrąglenie „tylko końcowe” zastąpione przez F1 (patrz wyżej).
- `context/archive/2026-11-25-readiness-score/reviews/impl-review.md:27-44` — F1: błąd zmiennoprzecinkowy na progu (bieg 50 km za 34 dni, próg 30.000000000000004), naprawiony przez `round2`; ten sam mechanizm mógł przesunąć wynik 79,4999 → 79.
- `context/archive/2026-11-25-workouts-pagination/` — wprowadzenie stronicowania (strona 4 pozycji, przycinanie numeru strony, ponowienie po 416).
- `context/foundation/lessons.md` — pełny smoke tylko lokalnie/CI; procedura lokalnego smoke (własny port, `.dev.vars` przed buildem).

## Related Research

- `context/archive/2026-11-25-readiness-score/research.md` — research reguły (S-03), m.in. przeliczenie przykładu referencyjnego (85,27 → 85).

## Open Questions

- **Gdzie umieścić scenariusz HTTP**: rozszerzyć `scripts/smoke.mjs` czy nowy skrypt (np. osobny krok w jobie `smoke`)? Decyzja dla `/10x-plan`; research wskazuje na osobny skrypt ze względu na częstotliwość zmian `smoke.mjs`.
- **Wynik na granicy kategorii przez całą regułę**: plan musi ręcznie (z PRD + F1) skonstruować dane dające 49/50 i 79/80; jeśli konstrukcja okaże się niemożliwa bez kopiowania wzoru z kodu, zostać przy progach `readinessCategory` i jednym przypadku `x,5` (zaokrąglenie sumy).
