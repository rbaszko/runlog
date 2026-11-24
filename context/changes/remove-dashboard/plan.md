# Usunięcie /dashboard i start po zalogowaniu na /workouts: plan implementacji

## Overview

Usuwamy `/dashboard`, czyli przykładową chronioną stronę ze startera. Nie ma jej w PRD, a jej przyciski powielają Topbar. Zalogowanego biegacza kierujemy zawsze na `/workouts`: po zalogowaniu i przy wejściu na stronę startową `/`, która dziś pokazuje mu „Zaloguj się / Załóż konto”.

## Current State Analysis

- `src/pages/dashboard.astro:1-41`: angielskie „Welcome, <e-mail>” i „This page is only for authenticated users”, linki „Treningi” i „Bieg docelowy” oraz „Sign out”, które powielają `Topbar.astro`. Wszystkie kolory wpisane na sztywno.
- Odwołania do `/dashboard`:
  - `src/components/Topbar.astro:16` (link „Dashboard”);
  - `src/middleware.ts:4` (`PROTECTED_ROUTES`);
  - `scripts/smoke.mjs:74` („dashboard redirects anonymous user”, zestaw readonly uruchamiany na produkcji), `:95` („dashboard renders for signed-in user”), `:136` („dashboard redirects after signout”);
  - `CLAUDE.md:39` („Protected page example”);
  - `README.md:181` (tabela tras), `:247` (opis trybu readonly).
- `src/pages/api/auth/signin.ts:19` po udanym logowaniu przekierowuje na `/`. Smoke oczekuje tego w kroku „signin accepts correct password” (`smoke.mjs:91-94`, `location: "/"`).
- `src/pages/index.astro` renderuje `Welcome.astro` bez sprawdzania sesji, więc zalogowany widzi tam CTA logowania.
- Roadmapa S-05 (`protected-pages-return`, `ready`) doda powrót na stronę docelową po logowaniu. Ta zmiana ustala tylko domyślny cel.
- `src/pages/api/auth/signout.ts:9` przekierowuje na `/`. Po wylogowaniu użytkownik jest anonimowy, więc widzi stronę startową bez zmian.

## Desired End State

- `/dashboard` zwraca 404. Plik strony, link w Topbarze i wpis w `PROTECTED_ROUTES` nie istnieją.
- Po udanym logowaniu biegacz trafia na `/workouts`.
- Zalogowany na `/` jest przekierowywany na `/workouts`, a niezalogowany widzi stronę startową jak dziś.
- Domyślny cel to jedna stała `DEFAULT_SIGNED_IN_PATH` w `src/lib/routes.ts`.
- Smoke (pełny lokalnie, readonly na produkcji) sprawdza 404 dla `/dashboard`, przekierowanie po logowaniu i przekierowanie z `/`.
- `CLAUDE.md` i `README.md` nie wspominają `/dashboard` jako strony aplikacji.

## What We're NOT Doing

- Powrót na stronę docelową po logowaniu (parametr `next` itp.). To S-05 (`protected-pages-return`).
- Przekierowanie `/dashboard` → `/workouts`. Decyzja: 404.
- Zmiany w `Welcome.astro` dla niezalogowanych (wygląd, literały). Osobna zmiana `/10x-ui`.
- Zmiany w `lessons.md` (wpis o smoke wspomina dashboard w opisie kontekstu, reguła pozostaje aktualna).
- Zmiany w `signout.ts` (po wylogowaniu `/` jest poprawnym celem).
- Wzmianki o „dashboard” Supabase i Cloudflare w `README.md` i `infrastructure.md` (dotyczą paneli usług, nie strony).

## Implementation Approach

Faza 1 usuwa stronę i wszystkie odwołania naraz, żeby żaden link ani test nie wskazywał na nieistniejącą trasę. Faza 2 zmienia przekierowania przez wspólną stałą. Smoke zmienia się razem z kodem w każdej fazie, więc po każdej fazie pełny lokalny smoke ma przechodzić.

## Critical Implementation Details

- **Lokalny pełny smoke:** wyłącznie według lekcji „Local full smoke” w `context/foundation/lessons.md`. `.dev.vars` podmieniony na lokalny Supabase przed buildem, preview na wolnym porcie innym niż 4321, `BASE_URL` na ten port, próbne logowanie potwierdzone w logach lokalnego `supabase_auth`, zatrzymanie tylko własnego procesu, przywrócenie `.dev.vars` i przebudowanie. Nigdy pełny smoke na produkcji.
- **Przekierowanie z `/`:** w `index.astro` (`Astro.locals.user` → `Astro.redirect(DEFAULT_SIGNED_IN_PATH)`), nie w middleware, które zostaje odpowiedzialne tylko za ochronę tras.

## Faza 1: Usunięcie dashboardu

### Overview

Strona `/dashboard` i wszystkie odwołania do niej znikają, a adres zwraca 404.

### Changes Required:

#### 1. Strona

**File**: `src/pages/dashboard.astro`

**Intent**: Usunąć pozostałość startera bez roli w produkcie.

**Contract**: plik usunięty, więc trasa `/dashboard` zwraca 404.

#### 2. Nawigacja i ochrona tras

**File**: `src/components/Topbar.astro`, `src/middleware.ts`

**Intent**: Brak linku i wpisu ochrony do nieistniejącej strony.

**Contract**: link „Dashboard” (`Topbar.astro:16-18`) usunięty. `PROTECTED_ROUTES` = `["/workouts", "/target-race"]`.

#### 3. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Testy nie wskazują na usuniętą stronę, a readonly pilnuje, że `/dashboard` nie wróci.

**Contract**: krok readonly „dashboard redirects anonymous user” → „dashboard is gone” (`request("/dashboard")`, `status: 404`). Krok „dashboard renders for signed-in user” usunięty (sesję potwierdzają kolejne kroki na `/workouts`). Krok „dashboard redirects after signout” → „workouts redirects after signout” (`/workouts`, `302`, `/auth/signin`).

#### 4. Dokumentacja

**File**: `CLAUDE.md`, `README.md`

**Intent**: Dokumentacja nie opisuje strony, której nie ma.

**Contract**: `CLAUDE.md:39` („Protected page example”) wskazuje `src/pages/workouts/index.astro`. `README.md`: wiersz `/dashboard` w tabeli tras zastąpiony wierszami `/workouts` i `/target-race` (strony chronione), a opis trybu readonly (`:247`) mówi o 404 dla `/dashboard` i przekierowaniach `/workouts`, `/target-race`.

### Success Criteria:

#### Automated Verification:

- `src/pages/dashboard.astro` nie istnieje
- W `src/` nie ma odwołań do `/dashboard`: `grep -rn '"/dashboard"\|href="/dashboard"' src` zwraca 0 linii
- `npm run build:gated` przechodzi (lint, `lint:ui`, `astro check`, build)
- Lokalny pełny smoke przechodzi (procedura z `lessons.md`)

#### Manual Verification:

- Topbar po zalogowaniu ma linki „Treningi”, „Bieg docelowy”, „Wyloguj” bez „Dashboard”
- `/dashboard` w przeglądarce pokazuje stronę 404

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 2: Start po zalogowaniu

### Overview

Zalogowany biegacz trafia na `/workouts` po logowaniu i przy wejściu na `/`.

### Changes Required:

#### 1. Domyślny cel

**File**: `src/lib/routes.ts` (nowy)

**Intent**: Jedno miejsce na domyślną stronę zalogowanego, które S-05 rozszerzy o powrót na stronę docelową.

**Contract**: `export const DEFAULT_SIGNED_IN_PATH = "/workouts";` z komentarzem wskazującym S-05 (`protected-pages-return`).

#### 2. Przekierowanie po logowaniu

**File**: `src/pages/api/auth/signin.ts`

**Intent**: Po udanym logowaniu biegacz trafia na listę treningów, nie na stronę z CTA logowania.

**Contract**: `context.redirect(DEFAULT_SIGNED_IN_PATH)` zamiast `context.redirect("/")` (l. 19). Ścieżki błędów bez zmian.

#### 3. Strona startowa dla zalogowanych

**File**: `src/pages/index.astro`

**Intent**: Zalogowany nie widzi zachęty do logowania.

**Contract**: we frontmatterze `if (Astro.locals.user) return Astro.redirect(DEFAULT_SIGNED_IN_PATH);`. Niezalogowany dostaje `Welcome` bez zmian.

#### 4. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Smoke pilnuje nowego przepływu.

**Contract**: „signin accepts correct password” oczekuje `location: "/workouts"`. Nowy krok w zestawie zapisów po zalogowaniu: „home redirects signed-in user” (`request("/")`, `302`, `/workouts`). Krok readonly „home renders” (anonimowo, `200`) bez zmian.

### Success Criteria:

#### Automated Verification:

- `src/lib/routes.ts` eksportuje `DEFAULT_SIGNED_IN_PATH`, a `signin.ts` i `index.astro` go importują
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi (procedura z `lessons.md`), w tym nowy krok „home redirects signed-in user”

#### Manual Verification:

- Logowanie w przeglądarce kończy się na `/workouts`
- Zalogowany, wpisując `/`, ląduje na `/workouts`; po wylogowaniu `/` pokazuje stronę startową

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- Brak runnera testów w repo. Logika sprowadza się do przekierowań, które sprawdza smoke.

### Integration Tests:

- `npm run smoke` lokalnie (pełny), według lekcji z `lessons.md`.
- Po deployu `SMOKE_MODE=readonly` na produkcji. Nowy krok readonly sprawdza 404 dla `/dashboard`.

### Manual Testing Steps:

1. Zaloguj się: lądujesz na `/workouts`.
2. Wejdź na `/`: przekierowanie na `/workouts`.
3. Topbar: brak „Dashboard”.
4. `/dashboard`: 404.
5. Wyloguj się: `/` pokazuje stronę startową.

## Performance Considerations

Brak. Jedno sprawdzenie `Astro.locals.user` na `/` (użytkownik jest już rozwiązany w middleware).

## Migration Notes

Nie dotyczy (brak zmian danych). Zakładki na `/dashboard` przestają działać (świadoma decyzja: 404).

## References

- Roadmapa: `context/foundation/roadmap.md` (S-05 `protected-pages-return`)
- Lessons: `context/foundation/lessons.md` (lokalny pełny smoke, smoke readonly na produkcji)
- Kod: `src/pages/dashboard.astro`, `src/pages/api/auth/signin.ts:19`, `src/pages/index.astro`, `src/middleware.ts:4`, `scripts/smoke.mjs:74,91-95,136`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Usunięcie dashboardu

#### Automated

- [x] 1.1 `src/pages/dashboard.astro` nie istnieje — 5b6507c
- [x] 1.2 W `src/` nie ma odwołań do `/dashboard` — 5b6507c
- [x] 1.3 `npm run build:gated` przechodzi — 5b6507c
- [x] 1.4 Lokalny pełny smoke przechodzi — 5b6507c

#### Manual

- [x] 1.5 Topbar po zalogowaniu bez „Dashboard” — 5b6507c
- [x] 1.6 `/dashboard` w przeglądarce pokazuje 404 — 5b6507c

### Phase 2: Start po zalogowaniu

#### Automated

- [x] 2.1 `DEFAULT_SIGNED_IN_PATH` w `src/lib/routes.ts`, używany w `signin.ts` i `index.astro` — 00d1495
- [x] 2.2 `npm run build:gated` przechodzi — 00d1495
- [x] 2.3 Lokalny pełny smoke przechodzi, w tym „home redirects signed-in user” — 00d1495

#### Manual

- [x] 2.4 Logowanie kończy się na `/workouts` — 00d1495
- [x] 2.5 Zalogowany na `/` ląduje na `/workouts`; po wylogowaniu `/` pokazuje stronę startową — 00d1495
