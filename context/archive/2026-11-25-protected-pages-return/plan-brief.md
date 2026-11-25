# Powrót na chronioną stronę po logowaniu (S-05): plan brief

> Full plan: `context/changes/protected-pages-return/plan.md`

## What & Why

PRD (`## Access Control`): niezalogowany biegacz przy wejściu na chronioną stronę trafia na logowanie i po nim wraca tam, gdzie chciał. Dziś zawsze ląduje na `/workouts`. Te same trasy niosą dwa długi z archiwum: brak `prerender = false` i walidacji zod w `/api/auth/*` (łamie twarde reguły `CLAUDE.md`) oraz dowolny tekst z `?error=` w czerwonym alercie (phishing, F1 z `ui-auth`).

## Starting Point

Middleware chroni `/workouts` i `/target-race` (`startsWith`) i przekierowuje na `/auth/signin` bez celu. Logowanie zawsze kończy się na `/workouts`. Cztery strony (`auth/signin`, `auth/signup`, `workouts/new`, `target-race/edit`) wyświetlają dosłownie `?error=`. Vitest jest już w `build:gated`.

## Desired End State

Wejście na np. `/target-race/edit` bez sesji → `/auth/signin?next=%2Ftarget-race%2Fedit` → po zalogowaniu (także przez rejestrację) z powrotem na `/target-race/edit`. Zewnętrzne lub podejrzane `next` → `/workouts`. Trasy auth mają `prerender = false` i zod. `?error=` wszędzie to kod; tekst z adresu nigdy nie trafia na stronę.

## Key Decisions Made

| Decision                | Choice                                                | Why (1 sentence)                              | Source |
| ----------------------- | ----------------------------------------------------- | --------------------------------------------- | ------ |
| Dokąd wolno wrócić      | Tylko pod chronionymi segmentami (lista z middleware) | Biała lista zamyka otwarte przekierowanie     | Plan   |
| Parametry adresu        | Ścieżka + query, bez `#`                              | Biegacz wraca dokładnie tam, gdzie był        | Plan   |
| Rejestracja             | `next` niesiony przez linki i potwierdzenie           | Nowy biegacz też wraca do celu                | Plan   |
| Zakres F1               | Wszystkie 4 strony z `?error=`                        | Jedna reguła zamyka wektor w całej aplikacji  | Plan   |
| Zalogowany na `/auth/*` | Przekierowanie do celu                                | Spójne z `/`, bez formularza dla zalogowanego | Plan   |
| Kody błędów             | Klucze komunikatów + mapa na stronie                  | Teksty formularza bez zmian, URL bez treści   | Plan   |

## Scope

**In scope:**

- `routes.ts`: `PROTECTED_ROUTES`, `isProtectedPath`, `safeNextPath`, `signInPathFor` + testy
- Middleware, strony i formularze auth, trasy signin/signup/signout
- `validation/auth.ts` (zod), kody w `auth-errors.ts`, kody w walidacji treningu i biegu
- Smoke (powrót, zewnętrzny `next`, wstrzyknięty tekst błędu), reguła w `CLAUDE.md`

**Out of scope:**

- Link z maila Supabase, ochrona `/api/*` w middleware, reset hasła, S-06, rate limiting

## Architecture / Approach

`src/lib/routes.ts` jest jedynym źródłem prawdy: middleware i trasy auth przepuszczają każdą wartość `next` przez `safeNextPath` przed `redirect()`. Błędy: trasa → `?error=<kod>`, strona → mapa kod → tekst (biała lista), nieznany kod → komunikat ogólny.

## Phases at a Glance

| Phase                           | What it delivers                                        | Key risk                                |
| ------------------------------- | ------------------------------------------------------- | --------------------------------------- |
| 1. Bezpieczny powrót            | `?next=` w całym przepływie, zalogowany omija `/auth/*` | Obejście białej listy (pokryte testami) |
| 2. Trasy auth zgodne z regułami | `prerender`, zod, kody na stronach auth                 | Zmiana kontraktu `?error=` łamie smoke  |
| 3. Kody w formularzach          | `workouts/new`, `target-race/edit` na kodach, reguła    | Rozjazd tekstów formularza i strony     |

**Prerequisites:** lokalny Supabase do pełnego smoke.
**Estimated effort:** 1 sesja, 3 fazy.

## Open Risks & Assumptions

- Mail potwierdzający Supabase nie niesie `next` — po potwierdzeniu przez mail biegacz trafia na stronę domyślną.
- Stare zakładki z `?error=<tekst>` pokażą komunikat ogólny.

## Success Criteria (Summary)

- Biegacz z linku do chronionej strony wraca na nią po zalogowaniu lub rejestracji.
- Żaden adres nie przekieruje poza aplikację ani nie wyświetli wstrzykniętego tekstu.
- Trasy auth spełniają twarde reguły `CLAUDE.md`.
