# Dodawanie treningów i lista (S-01) — Plan Brief

> Full plan: `context/changes/log-workouts/plan.md`

## What & Why

Biegacz dodaje trening (data, dystans, przewyższenie, opcjonalnie czas) i widzi listę swoich treningów — najnowsze na górze — z oznaczeniem tych, które liczą się do oceny gotowości. To dostarcza danych do gwiazdy przewodniej (S-03) i ustanawia wzorzec izolacji danych biegacza, który powielą kolejne wycinki.

## Starting Point

Aplikacja ma tylko auth (Supabase, middleware z `PROTECTED_ROUTES`, trasy POST + redirect), brak jakichkolwiek tabel i migracji, brak `zod` i brak runnera testów. Smoke test w CI sprawdza flow auth na lokalnym Supabase.

## Desired End State

Zalogowany biegacz z Topbar przechodzi na `/workouts`, widzi swoje treningi z badge „Liczy się do oceny” dla ostatnich 84 dni i przez `/workouts/new` dodaje kolejne (polski, mobilny formularz). Inny biegacz nie widzi tych danych — wymusza to RLS w bazie, a smoke w CI to sprawdza.

## Key Decisions Made

| Decision                  | Choice                                                                              | Why (1 sentence)                                                                                    |
| ------------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Pola wymagane             | Data, dystans, przewyższenie (może być 0); czas opcjonalny                          | Ocena w S-03 używa tylko tych trzech; brak czasu nie blokuje przepisywania starych treningów.       |
| Okno „liczy się do oceny” | Data ∈ [dziś − 83 dni, dziś] (84 dni)                                               | Zawsze 12 pełnych tygodni, bez skoków w poniedziałki; S-03 użyje tych samych 7-dniowych bloków.     |
| Daty w przyszłości        | Odrzucane (data ≤ dziś)                                                             | RunLog to dziennik wykonanych treningów; chroni przed literówkami zawyżającymi ocenę.               |
| Strefa „dziś”             | Stała Europe/Warsaw                                                                 | Deterministyczne (guardrail powtarzalności) i zgodne z grupą docelową.                              |
| Miejsce w UI              | Osobne `/workouts` (lista) i `/workouts/new` (formularz)                            | Wybór użytkownika: czystszy podział lista/formularz.                                                |
| Język nowych ekranów      | Polski (auth zostaje po angielsku)                                                  | Zgodny z grupą docelową i kategoriami z PRD.                                                        |
| Weryfikacja automatyczna  | Rozszerzony smoke: dodanie, lista, przyszła data, izolacja A/B                      | Pilnuje guardrailu prywatności w CI bez nowych zależności.                                          |
| Uprawnienia RLS           | Jawne `grant select, insert` + polityki `select`/`insert` tylko dla `authenticated` | Najmniejsze uprawnienia, niezależne od domyślnych grantów projektu; `update`/`delete` dojdą w S-04. |
| Walidacja                 | Jeden schemat zod (fabryka z parametrem `today`) dla klienta i API                  | Reguły się nie rozjadą, a „dziś” jest zawsze warszawskie.                                           |

## Scope

**In scope:**

- Migracja `workouts` z RLS i `on delete cascade` (pod S-06)
- Typy, serwis `src/lib/services/workouts.ts`, helper dat `src/lib/dates.ts`
- `/workouts` (lista z oznaczeniem, pusty stan), `/workouts/new` (wyspa React + hook), `POST /api/workouts`
- Linki w Topbar i na dashboardzie; ochrona tras w middleware
- Rozszerzony smoke, poprawka README, wdrożenie migracji na produkcję

**Out of scope:**

- Edycja/usuwanie (S-04), sortowanie (FR-005), paginacja
- Ocena gotowości i agregacja tygodniowa (S-03), runner testów jednostkowych (S-03)
- Tłumaczenie ekranów auth, strefa czasowa per biegacz, generowanie typów bazy

## Architecture / Approach

Astro SSR: strona `/workouts` pobiera dane serwerowo przez serwis i klienta Supabase z sesją biegacza (RLS filtruje po `auth.uid()`). Formularz `/workouts/new` to wyspa React z walidacją zod, wysyłająca klasyczny POST do `/api/workouts`, który waliduje tym samym schematem, zapisuje i przekierowuje (PRG, jak trasy auth). „Dziś” i okno 84 dni liczy jeden moduł `src/lib/dates.ts` (Europe/Warsaw), przekazywany też do wyspy z serwera.

## Phases at a Glance

| Phase                              | What it delivers                                     | Key risk                                                                               |
| ---------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------- |
| 1. Schemat danych i izolacja       | Tabela `workouts` z RLS, typy, serwis, helper dat    | Błąd w politykach RLS narusza guardrail prywatności i powieli się w kolejnych tabelach |
| 2. Lista treningów                 | Chroniona `/workouts` z oznaczeniem okna, nawigacja  | Granica okna liczona w UTC zamiast Europe/Warsaw                                       |
| 3. Dodawanie treningu              | zod, `POST /api/workouts`, `/workouts/new`           | Rozjazd walidacji klienta i serwera (data „dziś” w innej strefie)                      |
| 4. Smoke, dokumentacja i wdrożenie | Smoke z izolacją A/B, README, `db push` na produkcję | Merge przed migracją na produkcji → `/workouts` pada po auto-deployu                   |

**Prerequisites:** Docker + lokalny Supabase (`npx supabase start`); dostęp do produkcyjnego projektu Supabase dla `db push` (zgoda człowieka).
**Estimated effort:** ~2–3 sesje wieczorne w 4 fazach.

## Open Risks & Assumptions

- Biegacz poza strefą Europe/Warsaw przez kilka godzin doby nie wpisze „dzisiejszego” treningu — zaakceptowane.
- Po błędzie serwera formularz traci wpisane wartości — zaakceptowane, bo walidacja klienta łapie typowe błędy.
- Granice okna (dziś − 83 / − 84) weryfikowane ręcznie; testy jednostkowe dopiero w S-03.
- Ekrany auth po angielsku, nowe po polsku — przejściowo mieszany UI.
- Plan nie wymusza gałęzi funkcjonalnej (zaakceptowane ryzyko z przeglądu, F1): commit faz 2–3 wypchnięty na `main` przed `db push` zdeployuje `/workouts` bez tabeli na produkcji.

## Success Criteria (Summary)

- Biegacz dodaje trening na telefonie i od razu widzi go na liście z poprawnym oznaczeniem okna oceny.
- Treningi jednego biegacza są niewidoczne dla innego — potwierdzone w CI.
- Data z przyszłości i niepoprawne wartości są odrzucane z czytelnym polskim komunikatem.
