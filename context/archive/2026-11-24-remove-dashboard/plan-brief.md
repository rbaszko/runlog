# Usunięcie /dashboard i start po zalogowaniu na /workouts: plan brief

> Full plan: `context/changes/remove-dashboard/plan.md`

## What & Why

`/dashboard` to przykładowa chroniona strona ze startera: angielskie powitanie i przyciski, które powielają Topbar. Nie ma jej w PRD. Równocześnie zalogowany biegacz po logowaniu ląduje na stronie startowej z „Zaloguj się / Załóż konto”. Usuwamy wydmuszkę i kierujemy zalogowanego tam, gdzie ma co robić: na listę treningów.

## Starting Point

`dashboard.astro` jest podpięty w Topbarze, w `PROTECTED_ROUTES`, w 3 krokach smoke (jeden w zestawie readonly na produkcji) oraz w `CLAUDE.md` i `README.md`. Logowanie przekierowuje na `/`, a `/` nie rozróżnia zalogowanych.

## Desired End State

`/dashboard` zwraca 404 i nic do niego nie linkuje. Po zalogowaniu i przy wejściu na `/` zalogowany biegacz trafia na `/workouts`, a niezalogowany widzi stronę startową jak dziś. Smoke pilnuje obu rzeczy.

## Key Decisions Made

| Decision                     | Choice                                               | Why (1 sentence)                                          | Source                 |
| ---------------------------- | ---------------------------------------------------- | --------------------------------------------------------- | ---------------------- |
| Los `/dashboard`             | Usunąć                                               | Pozostałość startera, dubluje Topbar, brak w PRD          | Użytkownik (`/10x-ui`) |
| Stary adres `/dashboard`     | 404, bez przekierowania                              | Najczyściej, bez pozostałości                             | Plan                   |
| Zalogowany na `/`            | Przekierowanie na `/workouts`                        | Zalogowany nie widzi zachęty do logowania                 | Plan                   |
| Domyślny cel                 | Stała `DEFAULT_SIGNED_IN_PATH` w `src/lib/routes.ts` | S-05 dołoży powrót na stronę docelową w jednym miejscu    | Plan                   |
| Miejsce przekierowania z `/` | `index.astro`, nie middleware                        | Dotyczy jednej strony; middleware zostaje od ochrony tras | Plan                   |

## Scope

**In scope:**

- Usunięcie `dashboard.astro`, linku w Topbarze i wpisu w `PROTECTED_ROUTES`
- `signin.ts` i `index.astro` → `DEFAULT_SIGNED_IN_PATH`
- Smoke: readonly sprawdza 404 dla `/dashboard`, nowe oczekiwania po logowaniu
- `CLAUDE.md`, `README.md`

**Out of scope:**

- Powrót na stronę docelową po logowaniu (S-05)
- Wygląd strony startowej (osobna zmiana `/10x-ui`)
- `signout.ts`, `lessons.md`, wzmianki o panelach Supabase/Cloudflare

## Architecture / Approach

Middleware nadal chroni `/workouts` i `/target-race`. `signin.ts` i `index.astro` korzystają z jednej stałej, a S-05 zamieni ją później na „strona docelowa albo domyślna”.

## Phases at a Glance

| Phase                   | What it delivers                                   | Key risk                                                        |
| ----------------------- | -------------------------------------------------- | --------------------------------------------------------------- |
| 1. Usunięcie dashboardu | Brak strony i odwołań, `/dashboard` → 404          | Pominięte odwołanie (sprawdzane grepem i smoke)                 |
| 2. Start po zalogowaniu | `/workouts` po logowaniu i na `/` dla zalogowanych | Lokalny smoke trafiający w produkcję (procedura z `lessons.md`) |

**Prerequisites:** lokalny Supabase do pełnego smoke.
**Estimated effort:** 1 sesja, 2 małe fazy.

## Open Risks & Assumptions

- Ktoś z zakładką na `/dashboard` zobaczy 404 (świadoma decyzja).

## Success Criteria (Summary)

- Po zalogowaniu biegacz od razu widzi swoje treningi.
- W aplikacji nie ma ekranu, który niczemu nie służy.
- Smoke na produkcji wykryje, gdyby `/dashboard` wrócił.
