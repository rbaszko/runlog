<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Bieg docelowy (S-02)

- **Plan**: `context/changes/set-target-race/plan.md`
- **Scope**: Full plan (zakończone fazy; kod fazy 3 przejrzany jako kontekst, jej kroki wdrożeniowe 3.3–3.6 w toku)
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-24
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

## Evidence

- Diff `main...HEAD`: 3 commity (`1d38995`, `1162427`, `3a4c47f`); wszystkie pliki z planu obecne, brak brakujących.
- Drobne, nieszkodliwe odstępstwa: smoke używa `warsawDate(-2)` zamiast `-1`; link „Anuluj” w `edit.astro`, nie w komponencie formularza. Dodatki: `formatDaysUntil` w `src/lib/format.ts`, obsługa błędu odczytu na stronach, raport smoke wypisuje oba warunki body.
- Diff `roadmap.md` (20 linii) to przeformatowanie tabeli przez prettier po poszerzeniu kolumny statusu.
- Automatyczne: `npx supabase db reset` PASS, `npm run build:gated` PASS (0 errors, 0 warnings). Ręczne 1.3, 2.3–2.8 potwierdzone przez człowieka.
- Sprawdzone i OK: RLS/upsert (insert + update + select, brak delete, brak grantów dla anon), zgodność zod ↔ CHECK, `checkOrigin` domyślnie włączone (CSRF), `daysBetween` odporny na DST, prefill dystansu bez jednostki, izolacja A/B w smoke.

## Findings

### F1 — Błąd odczytu na /target-race/edit pozwala nadpisać bieg „w ciemno”

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/target-race/edit.astro:17-26
- **Detail**: Gdy `getTargetRace` rzuci błąd, strona pokazuje komunikat, ale też pusty formularz z nagłówkiem „Wpisz bieg docelowy”; zapis (upsert) zastępuje istniejący bieg, którego biegacz nie widział. Gałąź `!supabase || !user` nie ustawia błędu i wygląda jak „brak biegu”. `index.astro` obsługuje oba przypadki poprawnie.
- **Fix**: Przy błędzie odczytu (oraz braku klienta/użytkownika) pokazać `ServerError` i link „Wróć”, bez formularza — jak `index.astro`.
- **Decision**: FIXED — przy błędzie odczytu (i braku klienta/użytkownika) strona pokazuje ServerError + „Wróć”, bez formularza

### F2 — `grant update` na całą tabelę

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261124145154_create_target_races.sql:25
- **Detail**: Przez bezpośredni PostgREST właściciel może zmienić `id`, `created_at`, `updated_at` własnego wiersza i wpisać przeszłą `race_date`. RLS blokuje wpływ na innych biegaczy. Migracja nie jest jeszcze na produkcji.
- **Fix**: `grant update (name, race_date, distance_km, elevation_gain_m, updated_at)` zamiast update na całą tabelę.
- **Decision**: FIXED — `grant update (user_id, name, race_date, distance_km, elevation_gain_m, updated_at)`; user_id potrzebny, bo upsert PostgREST robi `do update set` na wszystkich wysłanych kolumnach (polityka wymusza auth.uid()); update `id`/`created_at` → permission denied

### F3 — Znak NUL w nazwie daje ogólny błąd zapisu

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/validation/target-race.ts (nameField)
- **Detail**: Postgres `text` odrzuca `\u0000`, więc biegacz widzi „Nie udało się zapisać…” zamiast błędu pola.
- **Fix**: Odrzucać znaki sterujące w nazwie komunikatem pola.
- **Decision**: FIXED — znaki sterujące (`\p{Cc}`) w nazwie → błąd pola „Nazwa biegu zawiera niedozwolone znaki”

### F4 — `?error=` pozwala wstawić dowolny tekst w pole błędu

- **Severity**: OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/target-race/edit.astro:15, src/pages/api/target-race.ts:12
- **Detail**: Bez XSS i bez open redirect, ale spreparowany link pokaże dowolny tekst. Ten sam wzorzec co `/workouts/new` i auth — zmiana dotyczyłaby całej aplikacji.
- **Fix**: Później, dla całej aplikacji: kody błędów mapowane na komunikaty po stronie serwera (poza zakresem S-02).
- **Decision**: SKIPPED — wzorzec całej aplikacji (auth, /workouts/new); poza zakresem S-02
