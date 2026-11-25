# Paginacja listy treningów — Plan Brief

> Full plan: `context/changes/workouts-pagination/plan.md`

## What & Why

Lista `/workouts` rośnie bez końca, bo pokazuje wszystkie treningi naraz. Dzielimy ją na strony po 4 treningi z prostą nawigacją, a edycja i usunięcie wracają na stronę, z której biegacz przyszedł. To zmiana spoza roadmapy (M-1 zamknięty, paginacji nie ma w PRD).

## Starting Point

`/workouts` pobiera pełną listę przez `listWorkouts`, którą współdzieli ocena gotowości na `/target-race`. Trasy edycji i usuwania przekierowują zawsze na `/workouts?notice=…`, czyli na początek listy.

## Desired End State

Biegacz widzi 4 najnowsze treningi, a pod listą „Nowsze” / „Strona X z Y” / „Starsze” (tylko gdy treningów jest więcej niż 4). Po poprawieniu lub usunięciu treningu ze strony 3 wraca na stronę 3 z komunikatem. Ocena gotowości i oznaczenie „Liczy się do oceny” działają jak dotąd.

## Key Decisions Made

| Decision            | Choice                                            | Why (1 sentence)                                                    |
| ------------------- | ------------------------------------------------- | ------------------------------------------------------------------- |
| Rozmiar strony      | 4 treningi                                        | Wybór biegacza; stała `WORKOUTS_PAGE_SIZE`, łatwa do zmiany.        |
| Kontrolki           | „Nowsze” / „Starsze” + „Strona X z Y”             | Bez JS, czytelne na 375 px, łatwe do sprawdzenia w smoke.           |
| Powrót po akcjach   | Edycja i usunięcie na tę samą stronę              | Biegacz nie traci miejsca; dodanie zawsze na stronę 1.              |
| Zły `?page=`        | Nieliczba/< 1 → 1, ponad zakres → ostatnia        | Zawsze sensowny widok, także po usunięciu ostatniej pozycji strony. |
| Przenoszenie strony | W adresie akcji (`/api/workouts/<id>?page=N`)     | `WorkoutForm` już przyjmuje `action`; bez ukrytych pól.             |
| Strona 1 w adresie  | Bez parametru `page`                              | Dzisiejsze adresy i sprawdzenia smoke zostają bez zmian.            |
| Ocena gotowości     | `listWorkouts` bez zmian, nowa `listWorkoutsPage` | Ocena musi liczyć się ze wszystkich treningów.                      |

## Scope

**In scope:**

- `src/lib/pagination.ts` z testami (parsowanie, liczba stron, przycinanie, adres powrotu)
- `listWorkoutsPage` w serwisie, `WorkoutsPagination.astro`, zmiany na `/workouts`
- Numer strony przez „Edytuj”, stronę edycji, formularz usunięcia i obie trasy
- Smoke, `/dev/ui`, zrzuty

**Out of scope:**

- Sortowanie (FR-005), wybór rozmiaru strony, numery stron, „Pokaż więcej”
- Zmiany w ocenie gotowości i `/target-race`, migracje
- Przekierowania poprawiające `?page=` w pasku adresu

## Architecture / Approach

Czysty moduł `pagination.ts` trzyma wszystkie reguły numerów stron. `listWorkoutsPage` najpierw liczy treningi, przycina stronę i dopiero potem pobiera wycinek, bo PostgREST zwraca 416 dla zakresu poza danymi. Numer strony płynie: lista → link „Edytuj” / akcja usunięcia → trasa → przekierowanie zbudowane przez `workoutsListPath`.

## Phases at a Glance

| Phase                                   | What it delivers                                         | Key risk                                                   |
| --------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------- |
| 1. Stronicowana lista                   | 4 treningi na stronę, nawigacja, obsługa złego `?page=`  | Błąd 416 przy zakresie poza danymi; niestabilna kolejność  |
| 2. Powrót na tę samą stronę i `/dev/ui` | Edycja/usunięcie wracają na stronę; stany w kitchen sink | Surowy tekst z `?page=` w `Location` — zawsze przez parser |

**Prerequisites:** lokalny Supabase do smoke (patrz `lessons.md`: własny port, `.dev.vars` podmieniony przed buildem).
**Estimated effort:** ~1–2 sesje, 2 fazy.

## Open Risks & Assumptions

- 4 na stronę to mało przy 3–4 treningach tygodniowo; zmiana to jedna stała.
- Zakładamy, że dwa krótkie zapytania (licznik + strona) są szybsze niż dzisiejsze pełne pobranie przy rosnącej liczbie treningów.

## Success Criteria (Summary)

- Przy 9 treningach widać 3 strony po 4/4/1, nawigacja działa bez JS i z klawiatury.
- Edycja i usunięcie ze strony N wracają na stronę N (albo na nową ostatnią) z komunikatem.
- Ocena gotowości na `/target-race` identyczna jak przed zmianą; smoke i `build:gated` zielone.
