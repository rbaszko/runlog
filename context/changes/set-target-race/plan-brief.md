# Bieg docelowy (S-02) — Plan Brief

> Full plan: `context/changes/set-target-race/plan.md`

## What & Why

Biegacz wpisuje swój bieg docelowy (opcjonalna nazwa, dystans, przewyższenie, data), widzi go i może go zmienić (FR-008). Gotowość w RunLog dotyczy zawsze konkretnego biegu, więc ten wycinek dostarcza drugie, po treningach z S-01, wejście do oceny gotowości (S-03).

## Starting Point

S-01 zbudował tabelę `workouts` z RLS, serwis, wspólny schemat zod z „dziś” w Europe/Warsaw, trasy POST z przekierowaniem (PRG), wyspę React z hookiem i smoke z izolacją A/B. Biegu docelowego nie ma ani w bazie, ani w UI.

## Desired End State

Zalogowany biegacz z Topbar lub dashboardu wchodzi na `/target-race`. Bez biegu widzi pusty stan. Z biegiem widzi kartę z nazwą, dystansem, przewyższeniem, datą i „za N dni”, a przy dacie, która minęła, prośbę o wpisanie nowego biegu. Przez `/target-race/edit` (formularz wypełniony aktualnymi danymi) wpisuje albo podmienia bieg. Inny biegacz nie widzi tych danych, co wymusza RLS i sprawdza smoke w CI.

## Key Decisions Made

| Decision                 | Choice                                                                 | Why (1 sentence)                                                                               |
| ------------------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| Model                    | Jeden bieg na biegacza: `unique (user_id)`, zapis to upsert            | PRD mówi o „biegu docelowym”; S-03 liczy ocenę bez wybierania biegu.                           |
| Zakres daty biegu        | `dziś ≤ data ≤ dziś + 1095 dni` (Europe/Warsaw)                        | PRD opisuje tylko czas do startu ≥ 0; górny limit łapie literówki w roku.                      |
| Nazwa                    | Opcjonalna, 1–100 znaków                                               | S-03 może pisać „Gotowość do: <nazwa>”, a koszt dodania pola teraz jest mały.                  |
| Miejsce w UI             | `/target-race` (podgląd) + `/target-race/edit` (formularz)             | Wybór użytkownika; lustro podziału `/workouts` i `/workouts/new`.                              |
| Usuwanie                 | Brak, tylko zmiana                                                     | Outcome S-02 to „wpisać, zobaczyć, zmienić”; dane i tak znikną z kontem (S-06, cascade).       |
| Data biegu, która minęła | Podgląd pokazuje „Data biegu minęła — wpisz nowy bieg”                 | Bieg zapisany wcześniej z czasem przemija; ocenę takiego biegu rozstrzyga S-03.                |
| Uprawnienia RLS          | Granty i polityki `select`/`insert`/`update` tylko dla `authenticated` | Upsert wymaga insert + update; brak `delete` zgodnie z zakresem.                               |
| Walidacja                | Fabryka `createTargetRaceSchema(today)` dla wyspy i API, limity z S-01 | Reguły klienta i serwera się nie rozjadą; limity dystansu i przewyższenia zgodne z treningami. |

## Scope

**In scope:**

- Migracja `target_races` z RLS (select/insert/update) i `on delete cascade`
- Typy, serwis `get`/`upsert`, schemat zod, `daysBetween` w `src/lib/dates.ts`
- `/target-race`, `/target-race/edit` (wyspa + hook), `POST /api/target-race`, middleware, linki (Topbar zawijający się na telefonie), prop `min` w `FormField`
- Smoke (wpis, zmiana, przeszła data, izolacja A/B), README, `db push` przed merge

**Out of scope:**

- Wiele biegów, historia biegów, usuwanie biegu, katalog biegów
- Ocena gotowości i jej zachowanie po dacie biegu (S-03)
- Zachowanie wpisanych wartości po błędzie serwera, runner testów jednostkowych

## Architecture / Approach

Strony Astro SSR pobierają bieg przez serwis i klienta Supabase z sesją biegacza (RLS filtruje po `auth.uid()`). Formularz to wyspa React z walidacją zod, wysyłająca klasyczny POST do `/api/target-race`. Trasa waliduje tym samym schematem, robi upsert po `user_id` i przekierowuje na podgląd. „Dziś” i dni do startu liczy `src/lib/dates.ts` (Europe/Warsaw).

## Phases at a Glance

| Phase                              | What it delivers                                             | Key risk                                                                     |
| ---------------------------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| 1. Schemat danych i izolacja       | Tabela `target_races` z RLS, typy, serwis, schemat zod       | Brak polityki `update` albo brak jawnego `user_id` psuje upsert              |
| 2. Podgląd i edycja                | `/target-race`, `/target-race/edit`, API, ochrona, nawigacja | Formularz edycji nie przyjmuje wartości z serwera (rozjazd formatu dystansu) |
| 3. Smoke, dokumentacja i wdrożenie | Smoke z izolacją A/B, README, `db push` na produkcję         | Merge przed migracją na produkcji → `/target-race` pada po auto-deployu      |

**Prerequisites:** Docker + lokalny Supabase (`npx supabase start`); dostęp do produkcyjnego Supabase dla `db push` (zgoda człowieka).
**Estimated effort:** ~1–2 sesje wieczorne w 3 fazach.

## Open Risks & Assumptions

- Biegacz z dwoma startami w sezonie podmienia bieg ręcznie. Zaakceptowane (jeden bieg).
- Bieg z datą, która minęła, nadal jest zapisany. Ocenę w takiej sytuacji ustali S-03.
- Granice dat (dziś, + 1095, − 1) częściowo weryfikowane ręcznie; testy jednostkowe dopiero w S-03.
- Po błędzie serwera formularz wraca do danych z bazy (jak w S-01).

## Success Criteria (Summary)

- Biegacz na telefonie wpisuje bieg docelowy, widzi go z liczbą dni do startu i może go zmienić.
- Bieg jednego biegacza jest niewidoczny dla innego, co potwierdza CI.
- Data z przeszłości i niepoprawne wartości są odrzucane z czytelnym polskim komunikatem.
