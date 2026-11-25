<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Strony auth na tokenach, wspólny układ z logo i polskie teksty

- **Plan**: context/changes/ui-auth/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-25
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 2 warnings, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

Uwagi: brak MISSING/DRIFT. EXTRA (łagodne, ujawnione): slot `icon` w AuthLayout, kody `email_exists` i `over_request_rate_limit`, 2 dodatkowe zrzuty, hover/focus na linku logo. Kryteria automatyczne powtórzone 2026-11-25: lint:ui 21 plików czysto, 0 angielskich tekstów, 0 `error.message`, build:gated OK.

## Findings

### F1 — Dowolny tekst z `?error=` wyświetlany w alercie (phishing)

- **Severity**: ⚠️ WARNING (istniało przed zmianą)
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/pages/auth/signin.astro:5, src/pages/auth/signup.astro:5, src/pages/api/auth/signin.ts:18, src/pages/api/auth/signup.ts:17
- **Detail**: Strony renderują dowolny tekst z `?error=` w czerwonym `role="alert"`. XSS nie ma (React escapuje), ale link `/auth/signin?error=Twoje konto zablokowane, zadzwoń pod …` pokazuje tekst atakującego na prawdziwej domenie. Teraz, gdy istnieje `auth-errors.ts`, można przekazywać kod zamiast tekstu.
- **Fix A ⭐ Recommended**: API przekierowuje z `?error=<kod>` (np. `invalid_credentials`, `unavailable`), strona mapuje kod przez `authErrorMessage({ code }, action)`; nieznany kod → komunikat ogólny.
  - Strength: Na stronie pojawia się tylko tekst z białej listy; zamyka wektor dla auth.
  - Tradeoff: Zmiana kontraktu `?error=` w 2 trasach i 2 stronach; krok smoke "signin rejects wrong password" sprawdza tylko przedrostek, więc dalej przejdzie.
  - Confidence: HIGH — mapowanie już istnieje, to przesunięcie miejsca wywołania.
  - Blind spot: `/workouts/new` i `/target-race/edit` też pokazują tekst z `?error=` — poza zakresem tej zmiany.
- **Fix B**: Odłożyć do follow-up razem z S-05 (te same trasy auth).
  - Strength: Zmiana UI zostaje wąska.
  - Tradeoff: Wektor zostaje na produkcji do S-05.
  - Confidence: MEDIUM.
  - Blind spot: Termin S-05 nieznany.
- **Decision**: SKIPPED — Fix B: odłożone do S-05, zapisane w follow-ups/review-fixes.md

### F2 — Nieznane błędy auth nie są logowane

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/api/auth/signin.ts:17, src/pages/api/auth/signup.ts:16
- **Detail**: Surowy komunikat dostawcy słusznie nie trafia do użytkownika, ale teraz ginie całkiem. `workouts/index.astro:24-26` loguje szczegóły przez `console.error` do logów Workers.
- **Fix**: W obu trasach przed przekierowaniem `console.error` z `error.code`, `error.status`, `error.message` (ten sam komentarz eslint-disable co w workouts).
- **Decision**: FIXED — console.error(code, status, message) w signin.ts i signup.ts

### F3 — Link logo poza landmarkiem

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality (a11y)
- **Location**: src/components/AuthLayout.astro:16-22
- **Detail**: Link „RunLog” stoi poza `<main>` i poza landmarkiem (reguła axe „region”). Reszta a11y OK: jeden h1, `<main>`, nazwa linku z tekstu, Logo aria-hidden.
- **Fix**: Owinąć link w `<header>`.
- **Decision**: FIXED — link w <header>

### F4 — AuthLayout w components, nie w layouts

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/AuthLayout.astro
- **Detail**: Komponent opakowuje `Layout` (cały dokument), a `Layout.astro` leży w `src/layouts/`.
- **Fix**: Przenieść do `src/layouts/AuthLayout.astro` i poprawić importy, `GUARDED_FILES` oraz regułę w CLAUDE.md.
- **Decision**: FIXED — przeniesione do src/layouts/AuthLayout.astro (importy, GUARDED_FILES, CLAUDE.md)

### F5 — `weak_password` na sztywno mówi o 6 znakach

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/auth-errors.ts:8
- **Detail**: Zgodne dziś z `supabase/config.toml` (min 6, bez klas znaków), ale jeśli hostowany projekt wymaga więcej, komunikat wprowadzi w błąd. Minimum 6 jest też w `SignUpForm.tsx:10` i placeholderze.
- **Fix**: Ogólne brzmienie: „Hasło jest za słabe. Wybierz dłuższe lub trudniejsze hasło.”
- **Decision**: FIXED — ogólne „Hasło jest za słabe. Wybierz dłuższe lub trudniejsze hasło.”

### F6 — Komunikat „Konto z tym adresem już istnieje” ujawnia istnienie konta

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/auth-errors.ts:5-6
- **Detail**: Surowy komunikat robił to samo; przy włączonym potwierdzaniu e-maila Supabase i tak ukrywa ten przypadek. Akceptowalne w MVP.
- **Fix**: Zaakceptować ryzyko (bez zmian).
- **Decision**: FIXED — user_already_exists/email_exists usunięte z mapy; ogólny „Nie udało się założyć konta. Jeśli masz już konto, zaloguj się.”
