# Dodawanie treningów i lista (S-01) — plan implementacji

## Overview

Biegacz może dodać trening (data, dystans, przewyższenie, opcjonalnie czas) i zobaczyć listę swoich treningów — najnowsze na górze — z oznaczeniem tych, które liczą się do oceny gotowości (okno ostatnich 84 dni, „dziś” w strefie Europe/Warsaw). To pierwsze dane domenowe RunLog: wycinek ustanawia wzorzec tabeli z izolacją per biegacz (RLS), który powielą S-02, S-04 i S-06.

Źródło: `context/foundation/roadmap.md` → S-01 (`log-workouts`), PRD FR-003, FR-004.

## Current State Analysis

- **Dane:** brak migracji i tabel; Supabase skonfigurowany (`supabase/config.toml`), migracje włączone (`supabase/config.toml:53-55`). `README.md:122` twierdzi, że aplikacja nie potrzebuje tabel — po tej zmianie to nieprawda.
- **Backend:** tylko trasy auth `src/pages/api/auth/{signin,signup,signout}.ts` — wzorzec: formularz POST → `context.redirect(...)`, błąd jako `?error=` w URL (`src/pages/api/auth/signin.ts:4-21`). Trasy auth nie walidują wejścia zod-em i nie eksportują `prerender = false`; nowe trasy muszą spełniać reguły z `CLAUDE.md`.
- **Auth:** `src/middleware.ts:4` — lista `PROTECTED_ROUTES` (dopasowanie `startsWith`), przekierowanie na `/auth/signin`. `context.locals.user` dostępny w każdej stronie i trasie. Klient Supabase (`src/lib/supabase.ts`) działa na kluczu anon z sesją w ciasteczkach, więc zapytania wykonują się jako rola `authenticated` z `auth.uid()` — RLS zadziała bez klucza service-role.
- **Frontend:** formularze to wyspy React z walidacją po stronie klienta i `noValidate` (`src/components/auth/SignInForm.tsx`), pola przez `FormField` (`src/components/auth/FormField.tsx`), błędy serwera przez `ServerError`. Styl: ciemne „cosmic” tło, karty `bg-white/10`. Brak katalogu `src/components/hooks/`. UI dotąd po angielsku.
- **Zależności:** brak `zod` w `package.json`.
- **Testy:** brak runnera testów (wprowadza go S-03). `scripts/smoke.mjs` sprawdza flow auth; `request()` zwraca tylko status i `location` (`scripts/smoke.mjs:29-42`). CI (`.github/workflows/ci.yml`, job `smoke`) uruchamia lokalny Supabase (który stosuje migracje) i pełny smoke na preview. Lokalnie potwierdzanie e-maila jest wyłączone (`supabase/config.toml:209`), więc smoke może zakładać i logować kolejnych użytkowników.
- **Deploy:** każdy push na `main` = deploy produkcji (lessons.md); migracje na produkcję tylko za zgodą człowieka przez `npx supabase link` + `npx supabase db push`, w stylu expand/contract (`context/changes/deployment/deployment-plan.md:87`).

## Desired End State

- Zalogowany biegacz wchodzi na `/workouts` (link w Topbar i na dashboardzie), widzi swoje treningi posortowane od najnowszej daty, każdy z datą, dystansem, przewyższeniem, czasem (lub „—”) i — dla treningów z okna [dziś − 83 dni, dziś] — oznaczeniem „Liczy się do oceny”. Przy braku treningów widzi pusty stan z zachętą do dodania.
- Z `/workouts` przechodzi do `/workouts/new`, wypełnia formularz (po polsku, wygodny na telefonie), a po zapisie wraca na listę z nowym treningiem.
- Niepoprawne dane (brak wymaganych pól, data w przyszłości, wartości spoza zakresu) są odrzucane zarówno w przeglądarce, jak i na serwerze, z czytelnym polskim komunikatem.
- Niezalogowany użytkownik na `/workouts` lub `/workouts/new` trafia na logowanie; `POST /api/workouts` bez sesji nic nie zapisuje.
- Biegacz nie widzi i nie może zapisać treningów innego biegacza — wymuszone przez RLS w bazie, nie tylko przez kod aplikacji.
- Pełny smoke w CI potwierdza dodanie, listę, odrzucenie daty z przyszłości i izolację między dwoma biegaczami.

### Key Discoveries:

- Wzorzec trasy POST + redirect + `?error=`: `src/pages/api/auth/signin.ts:4-21`.
- Wzorzec wyspy formularza z walidacją klienta i `noValidate`: `src/components/auth/SignInForm.tsx:12-48`; strona osadzająca z `client:load` i przekazaniem `?error=`: `src/pages/auth/signin.astro:3-16`.
- Ochrona tras: `src/middleware.ts:4,19-23` (`startsWith`, więc `/workouts` obejmie też `/workouts/new`).
- Smoke bez odczytu treści odpowiedzi: `scripts/smoke.mjs:29-42`; tryb `readonly` dla produkcji: `scripts/smoke.mjs:44-47`.
- Lokalne potwierdzanie e-maila wyłączone: `supabase/config.toml:209`.

## What We're NOT Doing

- Edycja i usuwanie treningów (S-04) — w tym polityki RLS `update`/`delete`.
- Sortowanie i filtrowanie listy (FR-005, nice-to-have); paginacja (mała skala danych).
- Ocena gotowości, agregacja tygodniowa, licznik treningów w oknie (S-03) — tu tylko oznaczenie pojedynczego treningu.
- Runner testów jednostkowych (S-03 wprowadza go wg roadmapy).
- Tłumaczenie istniejących ekranów auth/dashboardu na polski.
- Generowanie typów bazy (`supabase gen types`) — typy encji ręcznie w `src/types.ts`.
- Strefa czasowa per biegacz — stała Europe/Warsaw.
- Przyszłe daty treningów (planowanie treningów to Non-Goal PRD).
- Zachowanie wpisanych wartości formularza po błędzie serwera (walidacja klienta łapie przypadki typowe; błąd serwera wraca jako komunikat).

## Implementation Approach

Warstwy od dołu: migracja z RLS → typy, serwis i helper dat → strona listy (testowalna na danych wstawionych ręcznie) → walidacja + trasa API + formularz → smoke, dokumentacja, wdrożenie migracji. Jeden schemat zod (`src/lib/validation/workout.ts`) obsługuje zarówno wyspę formularza, jak i `POST /api/workouts`, żeby reguły nie rozjechały się. Logika „dziś” i okna 84 dni żyje w jednym czystym module `src/lib/dates.ts`, który S-03 użyje do oceny. Dostęp do danych zawsze przez klienta Supabase z sesją biegacza — izolację gwarantuje RLS; kod aplikacji dodatkowo sprawdza `locals.user`, ale nie jest jedyną barierą.

## Critical Implementation Details

- **Kolejność wdrożenia:** migracja musi trafić na produkcyjny Supabase (`npx supabase link` + `npx supabase db push`, za zgodą człowieka) **zanim** kod S-01 zostanie zmergowany do `main`. Workers Builds deployuje każdy push; bez tabeli `/workouts` zwróci błąd. Migracja jest czysto addytywna (expand), więc wcześniejsze wdrożenie nie psuje obecnej wersji.
- **„Dziś” w Europe/Warsaw:** wyznaczaj datę przez `Intl.DateTimeFormat` z `timeZone: "Europe/Warsaw"` (format `YYYY-MM-DD`), nie przez `new Date().toISOString()` (UTC) — inaczej między 00:00 a 01:00/02:00 czasu polskiego dzisiejszy trening zostałby odrzucony jako przyszły. Arytmetykę „− 83 dni” rób na datach kalendarzowych (np. `Date.UTC` z rozbitej daty), żeby zmiana czasu letniego nie przesuwała granicy. Ta sama funkcja musi być użyta w walidacji (data ≤ dziś) i w oznaczeniu na liście.
- **Walidacja klienta vs serwera:** wyspa formularza wykonuje się w przeglądarce biegacza (dowolna strefa), ale „dziś” musi być warszawskie w obu miejscach — schemat walidacji przyjmuje „dziś” jako parametr (np. fabryka schematu), a strona `/workouts/new` przekazuje wyspie wartość wyliczoną na serwerze.

## Phase 1: Schemat danych i izolacja

### Overview

Tabela `workouts` z RLS, typy encji, serwis dostępu do danych i helper dat. Po tej fazie dane da się zapisać i odczytać wyłącznie jako ich właściciel.

### Changes Required:

#### 1. Migracja tabeli treningów

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_create_workouts.sql`

**Intent**: Utworzyć pierwszą tabelę domenową z izolacją per biegacz. Usunięcie konta (S-06) ma kasować treningi kaskadowo.

**Contract**: `public.workouts`:

- `id uuid primary key default gen_random_uuid()`
- `user_id uuid not null default auth.uid() references auth.users(id) on delete cascade`
- `workout_date date not null` (check `>= '2000-01-01'`)
- `distance_km numeric(6,2) not null` (check `> 0 and <= 1000`)
- `elevation_gain_m integer not null` (check `>= 0 and <= 30000`)
- `duration_seconds integer null` (check `> 0 and < 360000`, czyli < 100 h)
- `created_at timestamptz not null default now()`
- indeks `(user_id, workout_date desc, created_at desc)`.

Jawne uprawnienia tabelowe: `grant select, insert on public.workouts to authenticated;` — bez grantów dla `anon` (nie polegamy na domyślnych grantach/ekspozycji Data API, które różnią się między projektami Supabase). RLS włączone. Polityki osobne per operacja i rola: `select` i `insert` dla `authenticated` z warunkiem `user_id = (select auth.uid())` (`using` / `with check`). Brak polityk dla `anon` (domyślna odmowa) oraz brak `update`/`delete` (dojdą w S-04). Komentarz w nagłówku pliku wyjaśnia, że to wzorzec do powielenia w kolejnych tabelach.

#### 2. Typy encji

**File**: `src/types.ts` (nowy)

**Intent**: Wspólne typy dla serwisu, stron i formularza.

**Contract**: `Workout` (wiersz z bazy w camelCase: `id`, `workoutDate: string` ISO `YYYY-MM-DD`, `distanceKm: number`, `elevationGainM: number`, `durationSeconds: number | null`, `createdAt: string`), `CreateWorkoutCommand` (bez `id`, `createdAt`, `userId`).

#### 3. Helper dat

**File**: `src/lib/dates.ts` (nowy)

**Intent**: Jedno źródło prawdy dla „dziś” i okna oceny, używane w S-01 (walidacja, oznaczenie) i S-03 (ocena).

**Contract**: `APP_TIME_ZONE = "Europe/Warsaw"`, `SCORING_WINDOW_DAYS = 84`, `todayInAppZone(now?: Date): string` (`YYYY-MM-DD`), `addDays(date: string, days: number): string`, `scoringWindowStart(today: string): string` (= `today − 83`), `isCountedTowardScore(workoutDate: string, today: string): boolean` (`start ≤ workoutDate ≤ today`, porównanie stringów ISO).

#### 4. Serwis treningów

**File**: `src/lib/services/workouts.ts` (nowy)

**Intent**: Oddzielić zapytania Supabase od stron i tras; mapować snake_case ↔ camelCase.

**Contract**: `listWorkouts(supabase, userId: string): Promise<Workout[]>` — jawny filtr `user_id = userId` (obrona w głąb; gwarancją izolacji pozostaje RLS), sortowanie `workout_date desc, created_at desc`; `createWorkout(supabase, command: CreateWorkoutCommand): Promise<Workout>` — insert bez podawania `user_id` (domyślne `auth.uid()`). Błędy Supabase rzucane jako `Error` z czytelnym komunikatem dla logów; strony/trasy decydują, co pokazać biegaczowi.

### Success Criteria:

#### Automated Verification:

- Migracja aplikuje się na czystej lokalnej bazie: `npx supabase db reset`
- Lint przechodzi: `npm run lint`
- Typy przechodzą: `npx astro check`

#### Manual Verification:

- W lokalnym Supabase Studio / SQL: RLS włączone na `public.workouts`, istnieją dokładnie polityki `select` i `insert` dla `authenticated`
- Zapytanie z JWT innego użytkownika nie zwraca treningów pierwszego, a insert z obcym `user_id` jest odrzucany

Procedura dla kryterium „JWT innego użytkownika” (SQL editor lokalnego Studio, po wstawieniu treningu użytkownikowi A): `begin; set local role authenticated; select set_config('request.jwt.claims', '{"sub":"<uuid B>","role":"authenticated"}', true); select * from public.workouts;` → 0 wierszy; następnie `insert into public.workouts (user_id, workout_date, distance_km, elevation_gain_m) values ('<uuid A>', current_date, 5, 0);` → błąd RLS; `rollback;`.

**Implementation Note**: Po zakończeniu fazy i przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka.

---

## Phase 2: Lista treningów

### Overview

Chroniona strona `/workouts` z listą treningów biegacza i oznaczeniem okna oceny, plus nawigacja.

### Changes Required:

#### 1. Ochrona tras

**File**: `src/middleware.ts`

**Intent**: Niezalogowany biegacz na `/workouts` i `/workouts/new` trafia na logowanie.

**Contract**: `PROTECTED_ROUTES` zawiera `"/workouts"` (dopasowanie `startsWith` obejmuje podstrony).

#### 2. Strona listy

**File**: `src/pages/workouts/index.astro` (nowy)

**Intent**: Serwerowo pobrać treningi przez `listWorkouts` i wyrenderować listę po polsku, mobile-first, w stylu istniejących stron (Layout, karta `bg-white/10`, Topbar).

**Contract**: Tytuł „Treningi”, przycisk/link „Dodaj trening” → `/workouts/new`. Każdy wiersz: data (format `pl-PL`, np. „23 lis 2026”), dystans (`12,5 km`), przewyższenie (`650 m D+`), czas (`h:mm:ss` lub „—”), badge „Liczy się do oceny” dla `isCountedTowardScore(workoutDate, todayInAppZone())`; treningi poza oknem wizualnie wyciszone. Krótka legenda nad listą: „Do oceny gotowości liczą się treningi z ostatnich 12 tygodni (84 dni).” Pusty stan: komunikat + link do dodania. Błąd pobrania: komunikat (komponent `ServerError`) zamiast listy, bez wycieku szczegółów. Formatowanie wartości w małych funkcjach w `src/lib/format.ts` (`formatWorkoutDate`, `formatDistance`, `formatDuration`), reużywalnych w S-04. Daty kalendarzowe `YYYY-MM-DD` formatuj z `timeZone: "UTC"` (lub z rozbitych części daty), nigdy w strefie lokalnej procesu — inaczej poza Workers (UTC) data może przesunąć się o dzień.

#### 3. Nawigacja

**File**: `src/components/Topbar.astro`, `src/pages/dashboard.astro`

**Intent**: Biegacz dociera do treningów bez znajomości URL.

**Contract**: Link „Treningi” → `/workouts` w Topbar (stan zalogowany) i na dashboardzie.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Typy przechodzą: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Niezalogowany: `/workouts` przekierowuje na `/auth/signin`
- Zalogowany bez treningów: widzi pusty stan z linkiem do dodania
- Z treningami wstawionymi przez SQL (dziś, dziś − 83, dziś − 84): sortowanie od najnowszego; dwa pierwsze z oznaczeniem „Liczy się do oceny”, trzeci bez
- Lista czytelna na szerokości telefonu (~375 px), bez poziomego przewijania

**Implementation Note**: Po zakończeniu fazy i przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka.

---

## Phase 3: Dodawanie treningu

### Overview

Walidacja zod współdzielona przez klienta i serwer, trasa `POST /api/workouts` i strona `/workouts/new` z wyspą formularza.

### Changes Required:

#### 1. Zależność zod

**File**: `package.json`

**Intent**: `CLAUDE.md` wymaga walidacji wejścia API zod-em; projekt jeszcze go nie ma.

**Contract**: `zod` w `dependencies` (aktualna stabilna wersja, `npm install zod`).

#### 2. Schemat walidacji

**File**: `src/lib/validation/workout.ts` (nowy)

**Intent**: Jedna definicja reguł dla formularza i API, z polskimi komunikatami.

**Contract**: `createWorkoutSchema(today: string)` przyjmuje surowe wartości formularza (stringi) i zwraca `CreateWorkoutCommand`:

- `workoutDate`: wymagana, format `YYYY-MM-DD`, `>= 2000-01-01`, `<= today` („Data nie może być z przyszłości”)
- `distanceKm`: wymagany, akceptuje przecinek lub kropkę dziesiętną, maks. 2 miejsca po przecinku, `> 0` i `<= 1000`
- `elevationGainM`: wymagane, liczba całkowita `0–30000` (0 dozwolone)
- `duration`: opcjonalny; pusty → `null`; format `h:mm:ss` lub `mm:ss` (minuty i sekundy `< 60`) → sekundy `> 0` i `< 360000`

Parsowanie czasu w helperze `parseDuration` w `src/lib/format.ts`, obok `formatDuration` z fazy 2 (para odwrotnych funkcji w jednym module).

#### 3. Trasa API

**File**: `src/pages/api/workouts.ts` (nowy)

**Intent**: Przyjąć formularz, zwalidować, zapisać, przekierować (PRG jak w auth).

**Contract**: `export const prerender = false`; `export const POST: APIRoute`. Bez `locals.user` → redirect `/auth/signin`. Brak klienta Supabase → redirect `/workouts/new?error=…`. Błąd walidacji → redirect `/workouts/new?error=<pierwszy komunikat zod>`. Błąd zapisu → redirect `/workouts/new?error=Nie udało się zapisać treningu. Spróbuj ponownie.` (szczegóły do `console.error`, widoczne w logach Workers). Sukces → redirect `/workouts`. Schemat tworzony z `todayInAppZone()`.

#### 4. Strona i wyspa formularza

**File**: `src/pages/workouts/new.astro`, `src/components/workouts/WorkoutForm.tsx`, `src/components/hooks/useWorkoutForm.ts` (nowe)

**Intent**: Formularz po polsku, wygodny na telefonie, z walidacją klienta tym samym schematem co serwer.

**Contract**: Strona przekazuje wyspie `today` (z serwera) i `serverError` (z `?error=`), `client:load`. Pola: „Data” (`type="date"`, `max=today`, domyślnie `today`), „Dystans (km)” (`inputMode="decimal"`), „Przewyższenie (m)” (`inputMode="numeric"`), „Czas (opcjonalnie, h:mm:ss)”. Formularz `method="POST" action="/api/workouts"` z `noValidate`; przy błędach walidacji klienta `preventDefault` i komunikaty pod polami (wzorzec `SignInForm`). Stan i walidacja w hooku `useWorkoutForm(today)`. Reużyj `FormField`, `SubmitButton`, `ServerError` z `src/components/auth/` (bez przenoszenia ich w tej zmianie). Link „Anuluj” → `/workouts`.

#### 5. Rozszerzenie FormField

**File**: `src/components/auth/FormField.tsx`

**Intent**: Formularz treningu potrzebuje klawiatury numerycznej i limitu daty, a `FormFieldProps` (`FormField.tsx:8-20`) tego nie obsługuje; rozszerzamy istniejący komponent zamiast pisać drugi.

**Contract**: Opcjonalne propsy `inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]` i `max?: string` przekazywane do `<input>`. Wstecznie kompatybilne — formularze auth bez zmian.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Typy przechodzą: `npx astro check`
- Build przechodzi: `npm run build`

#### Manual Verification:

- Dodanie treningu z poprawnymi danymi (w tym przecinek `12,5` i pusty czas) → powrót na `/workouts`, trening na górze listy z oznaczeniem
- Puste wymagane pola, data jutrzejsza, dystans 0, przewyższenie ujemne, czas `1:75:00` → komunikaty pod polami, brak wysyłki
- Wysłanie daty z przyszłości z pominięciem walidacji klienta (np. curl lub zmiana `max` w devtools) → redirect z komunikatem błędu, nic nie zapisane
- Formularz wygodny na telefonie (klawiatura numeryczna, natywny wybór daty)

**Implementation Note**: Po zakończeniu fazy i przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka.

---

## Phase 4: Smoke, dokumentacja i wdrożenie

### Overview

Automatyczna ochrona izolacji danych w CI, aktualizacja dokumentacji i wdrożenie migracji na produkcję przed merge'em.

### Changes Required:

#### 1. Rozszerzenie smoke testu

**File**: `scripts/smoke.mjs`

**Intent**: Pilnować w CI ścieżki dodawania i guardrailu prywatności (ryzyko nr 1 z roadmapy), bez nowych zależności.

**Contract**: `request()` zwraca też treść odpowiedzi (`body`); kroki mogą sprawdzać `bodyIncludes` / `bodyExcludes`. Słoik ciasteczek pozwala na drugą sesję (np. reset słoika przed logowaniem drugiego biegacza). Readonly (bezpieczne na produkcji): `/workouts` przekierowuje anonima na `/auth/signin`. Full, po zalogowaniu biegacza A:

- POST `/api/workouts` z unikalnym znacznikiem: przewyższenie losowe z zakresu 1000–9999 (4 cyfry — w pl-PL bez separatora tysięcy), dzisiejsza data → 302 `/workouts`
- GET `/workouts` zawiera znacznik **w formie renderowanej** (`<liczba> m D+`, zgodnie z `src/lib/format.ts`), nie surową wartość z formularza
- POST z datą dziś + 2 dni (margines na różnicę UTC w CI vs Europe/Warsaw) → 302 `/workouts/new?error=`

Potem signout, rejestracja i logowanie biegacza B: GET `/workouts` = 200 i **nie** zawiera znacznika A. Istniejące kroki auth bez zmian semantyki.

#### 2. Dokumentacja

**File**: `README.md`

**Intent**: README nie może twierdzić, że aplikacja nie ma tabel.

**Contract**: Sekcja o Supabase (`README.md:122`) opisuje tabelę `workouts`, `npx supabase db reset` lokalnie i zasadę wdrażania migracji na produkcję (`supabase link` + `db push` za zgodą, przed merge'em, expand/contract).

#### 3. Wdrożenie migracji na produkcję

**File**: — (operacja na produkcyjnym Supabase)

**Intent**: Tabela musi istnieć na produkcji, zanim kod trafi na `main`.

**Contract**: Człowiek uruchamia `npx supabase link` (jeśli nie podlinkowane) i `npx supabase db push`; potem merge PR przy zielonym CI; po deployu `SMOKE_MODE=readonly BASE_URL=https://runlog.rbaszko.workers.dev npm run smoke`.

### Success Criteria:

#### Automated Verification:

- Lint przechodzi: `npm run lint`
- Pełny smoke przechodzi lokalnie na preview z lokalnym Supabase: `npm run build && npm run preview` + `npm run smoke`
- Job `smoke` w CI zielony na PR

#### Manual Verification:

- Migracja zastosowana na produkcyjnym Supabase (`npx supabase db push`, za zgodą człowieka) przed merge'em
- Po deployu readonly smoke na produkcji przechodzi
- Na produkcji: dodanie treningu na telefonie i jego widoczność na liście z oznaczeniem

**Implementation Note**: Po zakończeniu fazy i przejściu weryfikacji automatycznej zatrzymaj się na ręczne potwierdzenie przez człowieka.

---

## Testing Strategy

### Unit Tests:

- Brak w tej zmianie (runner testów wchodzi w S-03). Kandydaci na pierwsze testy jednostkowe w S-03: `isCountedTowardScore` (granice dziś, dziś − 83, dziś − 84), `todayInAppZone` (przełom doby UTC/Warszawa, zmiana czasu), `parseDuration`, `createWorkoutSchema`.

### Integration Tests:

- Rozszerzony `scripts/smoke.mjs` (CI, lokalny Supabase): dodanie → lista → odrzucenie daty z przyszłości → izolacja między biegaczami A i B; readonly: przekierowanie anonima z `/workouts`.

### Manual Testing Steps:

1. Zaloguj się, wejdź z Topbar na „Treningi” — pusty stan.
2. Dodaj trening z dzisiejszą datą, dystansem `12,5`, przewyższeniem `0`, bez czasu — widoczny na górze z oznaczeniem i „—” w kolumnie czasu.
3. Dodaj trening sprzed 84 dni — widoczny bez oznaczenia; sprzed 83 dni — z oznaczeniem.
4. Spróbuj wpisać jutrzejszą datę — odrzucona.
5. Zaloguj się jako inny biegacz — nie widzi treningów pierwszego.
6. Powtórz 1–2 na telefonie.

## Performance Considerations

Mała skala danych (PRD `data_volume: small`) — lista bez paginacji, jedno zapytanie z indeksem `(user_id, workout_date desc, created_at desc)`. Polityki RLS używają `(select auth.uid())`, żeby funkcja była wyliczana raz na zapytanie.

## Migration Notes

Migracja czysto addytywna (nowa tabela) — zgodna z zasadą expand/contract; `wrangler rollback` kodu nie wymaga cofania bazy. Wdrożenie na produkcję przed merge'em kodu (patrz Critical Implementation Details).

## References

- Roadmapa: `context/foundation/roadmap.md` → S-01
- PRD: `context/foundation/prd.md` → FR-003, FR-004, `## Business Logic` (okno 12 tygodni), Guardrails
- Zasada migracji na produkcję: `context/changes/deployment/deployment-plan.md:87`
- Wzorzec trasy: `src/pages/api/auth/signin.ts:4-21`; wzorzec formularza: `src/components/auth/SignInForm.tsx`
- Lessons: `context/foundation/lessons.md` (natywne API zamiast lodash; `build:gated`; readonly smoke na produkcji)

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Schemat danych i izolacja

#### Automated

- [x] 1.1 Migracja aplikuje się na czystej lokalnej bazie: `npx supabase db reset` — 6573edb
- [x] 1.2 Lint przechodzi: `npm run lint` — 6573edb
- [x] 1.3 Typy przechodzą: `npx astro check` — 6573edb

#### Manual

- [x] 1.4 W lokalnym Supabase Studio / SQL: RLS włączone na `public.workouts`, istnieją dokładnie polityki `select` i `insert` dla `authenticated` — 6573edb
- [x] 1.5 Zapytanie z JWT innego użytkownika nie zwraca treningów pierwszego, a insert z obcym `user_id` jest odrzucany — 6573edb

### Phase 2: Lista treningów

#### Automated

- [x] 2.1 Lint przechodzi: `npm run lint` — 9b9bb34
- [x] 2.2 Typy przechodzą: `npx astro check` — 9b9bb34
- [x] 2.3 Build przechodzi: `npm run build` — 9b9bb34

#### Manual

- [x] 2.4 Niezalogowany: `/workouts` przekierowuje na `/auth/signin` — 9b9bb34
- [x] 2.5 Zalogowany bez treningów: widzi pusty stan z linkiem do dodania — 9b9bb34
- [x] 2.6 Z treningami wstawionymi przez SQL (dziś, dziś − 83, dziś − 84): sortowanie od najnowszego; dwa pierwsze z oznaczeniem „Liczy się do oceny”, trzeci bez — 9b9bb34
- [x] 2.7 Lista czytelna na szerokości telefonu (~375 px), bez poziomego przewijania — 9b9bb34

### Phase 3: Dodawanie treningu

#### Automated

- [x] 3.1 Lint przechodzi: `npm run lint` — 46ae2b7
- [x] 3.2 Typy przechodzą: `npx astro check` — 46ae2b7
- [x] 3.3 Build przechodzi: `npm run build` — 46ae2b7

#### Manual

- [x] 3.4 Dodanie treningu z poprawnymi danymi (w tym przecinek `12,5` i pusty czas) → powrót na `/workouts`, trening na górze listy z oznaczeniem — 46ae2b7
- [x] 3.5 Puste wymagane pola, data jutrzejsza, dystans 0, przewyższenie ujemne, czas `1:75:00` → komunikaty pod polami, brak wysyłki — 46ae2b7
- [x] 3.6 Wysłanie daty z przyszłości z pominięciem walidacji klienta (np. curl lub zmiana `max` w devtools) → redirect z komunikatem błędu, nic nie zapisane — 46ae2b7
- [x] 3.7 Formularz wygodny na telefonie (klawiatura numeryczna, natywny wybór daty) — 46ae2b7

### Phase 4: Smoke, dokumentacja i wdrożenie

#### Automated

- [x] 4.1 Lint przechodzi: `npm run lint` — 816064e
- [x] 4.2 Pełny smoke przechodzi lokalnie na preview z lokalnym Supabase: `npm run build && npm run preview` + `npm run smoke` — 816064e
- [x] 4.3 Job `smoke` w CI zielony na PR — 816064e

#### Manual

- [x] 4.4 Migracja zastosowana na produkcyjnym Supabase (`npx supabase db push`, za zgodą człowieka) przed merge'em
- [x] 4.5 Po deployu readonly smoke na produkcji przechodzi
- [x] 4.6 Na produkcji: dodanie treningu na telefonie i jego widoczność na liście z oznaczeniem
