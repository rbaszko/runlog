# Bieg docelowy (S-02) — plan implementacji

## Overview

Biegacz wpisuje swój bieg docelowy (opcjonalna nazwa, dystans, przewyższenie, data biegu), widzi go na stronie podglądu i może go zmienić. Biegacz ma co najwyżej jeden bieg docelowy, a nowy zapis zastępuje poprzedni. To drugie, po treningach (S-01), wejście do oceny gotowości (S-03). Realizuje FR-008.

## Current State Analysis

- S-01 (`log-workouts`, zarchiwizowany) ustanowił wzorzec, który ten wycinek powiela:
  - migracja z jawnymi grantami tylko dla `authenticated`, RLS z polityką per operacja i rola, `user_id default auth.uid()` oraz `on delete cascade` (pod S-06): `supabase/migrations/20261123133226_create_workouts.sql`,
  - serwis z mapowaniem snake_case → camelCase i normalizacją `numeric`: `src/lib/services/workouts.ts`,
  - fabryka schematu zod z parametrem `today` (Europe/Warsaw), wspólna dla wyspy i API: `src/lib/validation/workout.ts`,
  - trasa POST z PRG i błędem w `?error=`: `src/pages/api/workouts.ts`,
  - wyspa React z hookiem w `src/components/hooks/`: `src/components/workouts/WorkoutForm.tsx`, `src/components/hooks/useWorkoutForm.ts`,
  - smoke z izolacją A/B: `scripts/smoke.mjs`.
- Nie ma tabeli ani UI dla biegu docelowego. `PROTECTED_ROUTES` w `src/middleware.ts:4` obejmuje tylko `/dashboard` i `/workouts`.
- `src/lib/dates.ts` daje `todayInAppZone()` i `addDays()`. `src/lib/format.ts` daje `formatWorkoutDate`, `formatDistance` i `formatElevation`, które można użyć ponownie.
- Brak runnera testów jednostkowych (dojdzie w S-03). Weryfikacja automatyczna to `npm run build:gated` i `npm run smoke`.

## Desired End State

Zalogowany biegacz przechodzi z Topbar albo dashboardu na `/target-race`:

- bez biegu widzi pusty stan z przyciskiem „Wpisz bieg docelowy”,
- z biegiem widzi kartę: nazwa (jeśli jest), dystans, przewyższenie, data, „za N dni” (albo „dziś”), a gdy data już minęła, informację „Data biegu minęła — wpisz nowy bieg”. Na karcie jest link „Zmień”.

`/target-race/edit` to formularz wstępnie wypełniony aktualnym biegiem, albo pusty, gdy biegu nie ma. Zapis przechodzi przez `POST /api/target-race`, robi upsert jedynego wiersza biegacza i przekierowuje na `/target-race`. Dane innego biegacza są niewidoczne (RLS). Smoke w CI sprawdza wpis, zmianę, odrzucenie przeszłej daty i izolację A/B.

### Key Discoveries:

- Upsert z `onConflict: "user_id"` wymaga **obu** polityk, `insert` i `update`, oraz grantu `update`. Wzorzec z `workouts` ma tylko `select`/`insert` (`supabase/migrations/20261123133226_create_workouts.sql:23-38`).
- `user_id` ma default `auth.uid()` (`...create_workouts.sql:11`). Przy upsert z `onConflict: "user_id"` serwis **musi** przekazać `user_id` jawnie, bo inaczej PostgREST nie ma wartości do konfliktu. Polityka `with check (user_id = auth.uid())` i tak blokuje cudze id.
- Hook formularza S-01 inicjalizuje wartości na sztywno (`src/components/hooks/useWorkoutForm.ts:10-15`). Nowy hook przyjmie `initialValues` z serwera.
- `startsWith` w middleware (`src/middleware.ts:18`): wpis `"/target-race"` chroni też `/target-race/edit`.
- Smoke porównuje `location` przez `startsWith`. Dla sukcesu trzeba `exactLocation: true`, bo `/target-race/edit?error=` też zaczyna się od `/target-race` (`scripts/smoke.mjs:90-91`).

## What We're NOT Doing

- Wielu biegów docelowych, historii biegów ani wyboru „aktywnego” biegu.
- Usuwania biegu docelowego. Nie ma polityki ani grantu `delete`; dane znikną razem z kontem (S-06, cascade).
- Oceny gotowości i zachowania oceny dla biegu, którego data minęła (S-03).
- Katalogu biegów (v2, PRD Non-Goals).
- Zachowania wpisanych wartości po błędzie serwera. Formularz po przekierowaniu wraca do danych z bazy, tak jak w S-01.
- Tłumaczenia ekranów auth i runnera testów jednostkowych.

## Implementation Approach

Powielamy wzorzec S-01, wprowadzając tylko dwie różnice: jeden wiersz na biegacza (`unique (user_id)` i upsert) oraz formularz wstępnie wypełniony z serwera. Strony Astro pobierają bieg serwerowo przez serwis z sesją biegacza. Wyspa React waliduje tym samym schematem zod co API, a „dziś” przychodzi z serwera (Europe/Warsaw).

## Critical Implementation Details

**Kolejność wdrożenia.** Każdy push na `main` to deploy na produkcję (lessons.md). Prace idą na gałęzi `set-target-race` przez PR. Migrację na produkcję (`npx supabase db push`, za zgodą człowieka) trzeba wykonać **przed** merge. W przeciwnym razie `/target-race` po auto-deployu padnie na braku tabeli.

## Phase 1: Schemat danych i izolacja

### Overview

Tabela `target_races` z RLS, typy domenowe, serwis odczytu i upsertu oraz wspólny schemat walidacji.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_create_target_races.sql`

**Intent**: Tabela przechowująca jeden bieg docelowy na biegacza, izolowana według wzorca z `workouts`. Rozszerza go o `update` (potrzebny do upsertu), bez `delete`.

**Contract**:

- Kolumny: `id uuid pk default gen_random_uuid()`, `user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade`, `name text null check (char_length(name) between 1 and 100)`, `race_date date not null check (race_date >= date '2000-01-01')`, `distance_km numeric(6,2) not null check (> 0 and <= 1000)`, `elevation_gain_m integer not null check (>= 0 and <= 30000)`, `created_at timestamptz not null default now()`, `updated_at timestamptz not null default now()`.
- Komentarz tabeli i nagłówek pliku z opisem wzorca, jak w `workouts`.
- `revoke all ... from anon, authenticated`; `grant select, insert, update ... to authenticated`.
- `enable row level security`; polityki `target_races_select_own_authenticated` (using), `target_races_insert_own_authenticated` (with check), `target_races_update_own_authenticated` (using + with check). Wszystkie mają warunek `user_id = (select auth.uid())`.
- Unikalność `user_id` daje indeks, więc osobny indeks nie jest potrzebny.

#### 2. Typy

**File**: `src/types.ts`

**Intent**: Typ domenowy biegu docelowego i komenda zapisu, analogicznie do `Workout`/`CreateWorkoutCommand`.

**Contract**: `TargetRace { id; name: string | null; raceDate: string (YYYY-MM-DD); distanceKm: number; elevationGainM: number; createdAt; updatedAt }`; `UpsertTargetRaceCommand = Omit<TargetRace, "id" | "createdAt" | "updatedAt">`.

#### 3. Serwis

**File**: `src/lib/services/target-race.ts`

**Intent**: Odczyt i zapis jedynego biegu biegacza. RLS jest główną barierą, jawny filtr po `userId` to obrona w głąb (jak w `workouts.ts`).

**Contract**:

- `getTargetRace(supabase, userId): Promise<TargetRace | null>`: `.eq("user_id", userId).maybeSingle()`.
- `upsertTargetRace(supabase, userId, command): Promise<TargetRace>`: `.upsert({ user_id: userId, name, race_date, distance_km, elevation_gain_m, updated_at: new Date().toISOString() }, { onConflict: "user_id" }).select(...).single()`.
- `distance_km` normalizowany przez `Number()` (numeric z PostgREST bywa stringiem). Błędy zgłaszane jako `Error` z prefiksem nazwy funkcji.

#### 4. Walidacja

**File**: `src/lib/validation/target-race.ts`

**Intent**: Jedna definicja reguł dla wyspy i `POST /api/target-race`, w tym samym stylu co `src/lib/validation/workout.ts` (komunikaty po polsku, przecinek dziesiętny).

**Contract**:

- `TargetRaceFormValues { name; raceDate; distanceKm; elevationGainM }` (stringi), `TARGET_RACE_FORM_FIELDS`, `targetRaceFormValuesFromFormData(form)`.
- `createTargetRaceSchema(today)` → `UpsertTargetRaceCommand`.
- Pola:
  - `name`: trim, pusty → `null`, > 100 znaków → błąd.
  - `raceDate`: wymagana i poprawna (ten sam trik z `addDays(value, 0)`), `≥ today` („Data biegu nie może być z przeszłości”), `≤ addDays(today, MAX_RACE_DAYS_AHEAD)` przy `MAX_RACE_DAYS_AHEAD = 1095` („Data biegu może być najwyżej 3 lata naprzód”).
  - `distanceKm` i `elevationGainM`: te same reguły i limity co w treningu, z komunikatami o biegu.
- Limity dystansu i przewyższenia importowane z `workout.ts` (`MAX_DISTANCE_KM`, `MAX_ELEVATION_GAIN_M`), żeby się nie rozjechały z migracją.

### Success Criteria:

#### Automated Verification:

- Migracja aplikuje się na czystej bazie: `npx supabase db reset`
- Lint, typy i build przechodzą: `npm run build:gated`

#### Manual Verification:

- W Supabase Studio lokalnie: tabela `target_races` ma włączony RLS i dokładnie trzy polityki (select/insert/update) dla `authenticated`, bez polityki delete

**Implementation Note**: Po przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka przed kolejną fazą.

---

## Phase 2: Podgląd i edycja

### Overview

Chronione strony `/target-race` i `/target-race/edit`, trasa `POST /api/target-race` i nawigacja.

### Changes Required:

#### 1. Ochrona tras

**File**: `src/middleware.ts`

**Intent**: Niezalogowany użytkownik wchodzący na podgląd lub edycję biegu trafia na logowanie.

**Contract**: `PROTECTED_ROUTES` zawiera `"/target-race"`.

#### 2. Trasa API

**File**: `src/pages/api/target-race.ts`

**Intent**: Waliduje formularz wspólnym schematem i robi upsert biegu biegacza (PRG), wzorem `src/pages/api/workouts.ts`.

**Contract**: `export const prerender = false`; `POST`. Brak użytkownika → redirect `/auth/signin`. Błąd walidacji lub zapisu → redirect `/target-race/edit?error=<komunikat>` (błąd zapisu: ogólny komunikat i `console.error`). Sukces → redirect `/target-race`.

#### 3. Strona podglądu

**File**: `src/pages/target-race/index.astro`

**Intent**: Pokazuje bieg albo pusty stan z wezwaniem do wpisania biegu.

**Contract**:

- Serwerowo `getTargetRace(supabase, user.id)` i `today = todayInAppZone()`.
- Pusty stan: tekst i link „Wpisz bieg docelowy” → `/target-race/edit`.
- Karta: nazwa (gdy jest), dystans (`formatDistance`), przewyższenie (`formatElevation`), data (`formatWorkoutDate`), dni do startu (`daysUntil`: „dziś”, „za 1 dzień”, „za N dni”), a dla daty przeszłej informacja „Data biegu minęła — wpisz nowy bieg”. Link „Zmień” → `/target-race/edit`.
- Layout, Topbar i styl kart jak `/workouts`. Mobilny układ (wąska kolumna).

#### 4. Liczba dni do startu

**File**: `src/lib/dates.ts`

**Intent**: Różnica dni kalendarzowych między „dziś” a datą biegu, liczona na `Date.UTC`, żeby zmiana czasu jej nie przesuwała. S-03 użyje jej do oczekiwanego poziomu.

**Contract**: `daysBetween(from: string, to: string): number` (ujemna, gdy `to < from`).

#### 5. Strona edycji i wyspa

**Files**: `src/pages/target-race/edit.astro`, `src/components/target-race/TargetRaceForm.tsx`, `src/components/hooks/useTargetRaceForm.ts`, `src/components/auth/FormField.tsx`

**Intent**: Formularz wstępnie wypełniony aktualnym biegiem z walidacją klienta tym samym schematem co API, wzorem `/workouts/new`.

**Contract**:

- Strona liczy `today` i pobiera bieg serwerowo, przekazuje `today`, `initialValues` (stringi; dystans jako `String(distanceKm).replace(".", ",")` — **nie** `formatDistance`, który dokleja „ km” i wywaliłby walidację przy ponownym zapisie; brak biegu → puste pola) i `serverError` z `?error=` do `<TargetRaceForm client:load />`.
- `FormField` dostaje opcjonalny prop `min?: string`, przekazywany do `<input>` analogicznie do istniejącego `max` (`src/components/auth/FormField.tsx:9-22`).
- Nagłówek: „Wpisz bieg docelowy” albo „Zmień bieg docelowy”, zależnie od tego, czy bieg istnieje.
- Hook `useTargetRaceForm(today, initialValues)` ma to samo API co `useWorkoutForm` (`values`, `errors`, `setField`, `handleSubmit`).
- Formularz: `method="POST" action="/api/target-race"`, `noValidate`. Pola: nazwa (opcjonalna), data (`min={today}`), dystans, przewyższenie. Używa `FormField`, `SubmitButton` i `ServerError`. Link „Anuluj” → `/target-race`.

#### 6. Nawigacja

**Files**: `src/components/Topbar.astro`, `src/pages/dashboard.astro`

**Intent**: Bieg docelowy dostępny z każdego ekranu zalogowanego biegacza.

**Contract**: link „Bieg docelowy” → `/target-race` w Topbar (obok „Treningi”) i przycisk na dashboardzie obok „Treningi”. Topbar ma wtedy e-mail i cztery akcje w jednym rzędzie `justify-between` (`src/components/Topbar.astro:5-21`), więc na wąskim ekranie (~360 px) musi się zawijać (`flex-wrap` w kontenerze i grupie linków) bez poziomego przewijania; e-mail obcięty (`truncate`) albo ukryty poniżej `sm`.

### Success Criteria:

#### Automated Verification:

- Lint, typy i build przechodzą: `npm run build:gated`
- Istniejący smoke przechodzi lokalnie: `npm run smoke`

#### Manual Verification:

- Bez biegu `/target-race` pokazuje pusty stan; po wpisaniu biegu karta pokazuje nazwę, dystans, przewyższenie, datę i „za N dni”
- Zmiana biegu nadpisuje poprzedni (w bazie nadal jeden wiersz biegacza), a formularz edycji otwiera się z aktualnymi wartościami
- Data z przeszłości, data dalej niż 3 lata, pusty dystans i ujemne przewyższenie są odrzucane z polskim komunikatem (klient i serwer)
- Bieg płaski (przewyższenie 0) i bieg bez nazwy zapisują się poprawnie
- Na telefonie (wąski widok przeglądarki) obie strony są czytelne i formularz da się wypełnić
- Niezalogowany użytkownik na `/target-race/edit` trafia na logowanie

Notka (plan-review F2): kryterium „Na telefonie… obie strony są czytelne” obejmuje też Topbar z czterema akcjami — bez poziomego przewijania przy ~360 px.

**Implementation Note**: Po przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka przed kolejną fazą.

---

## Phase 3: Smoke, dokumentacja i wdrożenie

### Overview

Rozszerzony smoke pilnujący zapisu, zmiany, walidacji daty i izolacji. Dokumentacja schematu i wdrożenie migracji na produkcję przed merge.

### Changes Required:

#### 1. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: CI weryfikuje wpis, zmianę, walidację i izolację A/B biegu docelowego.

**Contract**:

- `readonlySteps`: „target race redirects anonymous user” (`/target-race` → 302 `/auth/signin`).
- `writeSteps`, po krokach treningów (biegacz A):
  - pusty stan `/target-race` (body zawiera tekst pustego stanu),
  - POST z unikalną nazwą-markerem A1 → 302 dokładnie `/target-race`,
  - `/target-race` zawiera A1,
  - POST z markerem A2 → 302 `/target-race`,
  - `/target-race` zawiera A2 i nie zawiera A1,
  - POST z datą `warsawDate(-1)` → 302 `/target-race/edit?error=`.
- Po zalogowaniu biegacza B: `/target-race` nie zawiera A2.
- Daty w formularzu przez istniejący `warsawDate(offset)`.

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: Sekcja „Database schema and migrations” opisuje nową tabelę i jej politykę (jeden wiersz na biegacza, bez delete). Opis smoke wymienia bieg docelowy.

**Contract**: wpis `target_races` obok `workouts` w sekcji schematu.

#### 3. Wdrożenie

**Intent**: Migracja trafia na produkcję przed kodem, który od niej zależy.

**Contract**: gałąź `set-target-race` i PR. Zielone CI (`ci`, `smoke`). Za zgodą człowieka `npx supabase db push`, a dopiero potem merge. Po deployu `BASE_URL=https://runlog.rbaszko.workers.dev SMOKE_MODE=readonly npm run smoke` (nigdy pełny smoke na produkcji).

### Success Criteria:

#### Automated Verification:

- Pełny smoke przechodzi lokalnie na czystej bazie: `npx supabase db reset && npm run smoke`
- Lint, typy i build przechodzą: `npm run build:gated`
- CI na PR zielone (`ci`, `smoke`)

#### Manual Verification:

- `npx supabase db push` wykonany na produkcji za zgodą człowieka przed merge
- Po deployu readonly smoke na produkcji przechodzi: `SMOKE_MODE=readonly npm run smoke`
- Na produkcji biegacz wpisuje i zmienia bieg docelowy na telefonie

**Implementation Note**: Po przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka.

---

## Testing Strategy

### Unit Tests:

- Brak runnera (dojdzie w S-03). Granice dat (`today`, `today + 1095`, `today − 1`) sprawdzane ręcznie w fazie 2 i automatycznie dla daty przeszłej w smoke.

### Integration Tests:

- Smoke: anonim → logowanie; wpis, zmiana (upsert nadpisuje), odrzucenie przeszłej daty, izolacja A/B.

### Manual Testing Steps:

1. Zaloguj się, wejdź na `/target-race` i sprawdź pusty stan.
2. Wpisz bieg „Test 100” (100 km, 4000 m, data za 7 tygodni) i sprawdź kartę oraz „za 49 dni”.
3. Kliknij „Zmień” i sprawdź, że pola są wypełnione. Zmień dystans na 50,5 i zapisz; karta pokazuje nową wartość.
4. Spróbuj daty wczorajszej i daty za 4 lata; oba zapisy są odrzucone z komunikatem.
5. Zapisz bieg bez nazwy z przewyższeniem 0.
6. Sprawdź widok na wąskim ekranie.

## Performance Considerations

Pomijalne. Jeden wiersz na biegacza, odczyt po unikalnym indeksie.

## Migration Notes

Nowa tabela, migracja addytywna (expand). Rollback kodu (`wrangler rollback`) nie wymaga cofania bazy.

## References

- Roadmapa: `context/foundation/roadmap.md` (S-02, Open Roadmap Question 1)
- PRD: `context/foundation/prd.md` (FR-008, Business Logic, Access Control)
- Wzorzec S-01: `context/archive/2026-11-23-log-workouts/plan.md`
- Migracja wzorcowa: `supabase/migrations/20261123133226_create_workouts.sql`
- Walidacja wzorcowa: `src/lib/validation/workout.ts`
- Trasa wzorcowa: `src/pages/api/workouts.ts`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Schemat danych i izolacja

#### Automated

- [x] 1.1 Migracja aplikuje się na czystej bazie: `npx supabase db reset` — 1d38995
- [x] 1.2 Lint, typy i build przechodzą: `npm run build:gated` — 1d38995

#### Manual

- [x] 1.3 W Supabase Studio lokalnie: tabela `target_races` ma włączony RLS i dokładnie trzy polityki (select/insert/update) dla `authenticated`, bez polityki delete — 1d38995

### Phase 2: Podgląd i edycja

#### Automated

- [x] 2.1 Lint, typy i build przechodzą: `npm run build:gated` — 1162427
- [x] 2.2 Istniejący smoke przechodzi lokalnie: `npm run smoke` — 1162427

#### Manual

- [x] 2.3 Bez biegu `/target-race` pokazuje pusty stan; po wpisaniu biegu karta pokazuje nazwę, dystans, przewyższenie, datę i „za N dni” — 1162427
- [x] 2.4 Zmiana biegu nadpisuje poprzedni (w bazie nadal jeden wiersz biegacza), a formularz edycji otwiera się z aktualnymi wartościami — 1162427
- [x] 2.5 Data z przeszłości, data dalej niż 3 lata, pusty dystans i ujemne przewyższenie są odrzucane z polskim komunikatem (klient i serwer) — 1162427
- [x] 2.6 Bieg płaski (przewyższenie 0) i bieg bez nazwy zapisują się poprawnie — 1162427
- [x] 2.7 Na telefonie (wąski widok przeglądarki) obie strony są czytelne i formularz da się wypełnić — 1162427
- [x] 2.8 Niezalogowany użytkownik na `/target-race/edit` trafia na logowanie — 1162427

### Phase 3: Smoke, dokumentacja i wdrożenie

#### Automated

- [x] 3.1 Pełny smoke przechodzi lokalnie na czystej bazie: `npx supabase db reset && npm run smoke` — 3a4c47f
- [x] 3.2 Lint, typy i build przechodzą: `npm run build:gated` — 3a4c47f
- [ ] 3.3 CI na PR zielone (`ci`, `smoke`)

#### Manual

- [ ] 3.4 `npx supabase db push` wykonany na produkcji za zgodą człowieka przed merge
- [ ] 3.5 Po deployu readonly smoke na produkcji przechodzi: `SMOKE_MODE=readonly npm run smoke`
- [ ] 3.6 Na produkcji biegacz wpisuje i zmienia bieg docelowy na telefonie
