# Testy e2e krytycznych ścieżek w przeglądarce — plan wdrożenia (faza 3 planu testów)

## Overview

Faza 3 z `context/foundation/test-plan.md` §3 („Krytyczne ścieżki w przeglądarce”, ryzyka #4, #1). Pierwsza warstwa e2e (Playwright) chroni granicę, której nie widzi żaden obecny test: wyspa React ↔ natywny POST ↔ trasa API. Kolejność wg zasad M3L4 w `CLAUDE.md`: jednorazowo `/10x-e2e-setup`, potem `/10x-e2e` ryzyko po ryzyku. Testy działają w jobie `smoke` w CI. Kod aplikacji się nie zmienia.

## Current State Analysis

- Formularze auth i treningu to wyspy React (`client:load`) wysyłające natywny POST; nazwy pól = `id` (`src/components/auth/FormField.tsx`). Smoke i scenariusz HTTP wysyłają dane prosto do `/api/*`, więc nie wykryją zmiany pola, `preventDefault`, braku hydratacji ani zepsutego `action` (`research.md` → „Ryzyko #4”).
- Wynik oceny z danych w bazie dowodzi scenariusz HTTP fazy 1; ścieżka formularz treningu → ocena nie ma testu (`research.md` → „Ryzyko #1”).
- Playwright nie istnieje (brak configu, katalogu testów, zależności).
- `PasswordToggle` ma `aria-label` „Pokaż hasło”/„Ukryj hasło”; w rejestracji jest „Powtórz hasło” — `getByLabel("Hasło")` wymaga `{ exact: true }`.

## Desired End State

- `npm run test:e2e` (Playwright, Chromium) na zbudowanej aplikacji z lokalnym Supabase: projekt `setup` zakłada konto przez formularz rejestracji, loguje przez formularz logowania i zapisuje `storageState`; testy sprawdzają listę treningów po zalogowaniu, alert złego hasła, walidację pustych pól w przeglądarce i zmianę oceny po dodaniu treningu przez formularz („Za mało danych” → 46 „Niegotowy”).
- Bezpiecznik: config odmawia uruchomienia, gdy cel nie jest lokalny albo `.dev.vars` wskazuje Supabase spoza localhost.
- Job `smoke` w CI instaluje Chromium i uruchamia e2e; ruleset wymaga `smoke`.
- `context/foundation/test-stack.md` opisuje stos e2e; `test-plan.md` §6.4 opisuje wzorzec.

### Key Discoveries:

- Etykiety: „E-mail”, „Hasło” (exact), „Powtórz hasło”; przyciski „Zaloguj się”, „Załóż konto” (`src/components/auth/SignUpForm.tsx:152`), „Zapisz trening”, „Zapisz bieg docelowy”, „Wyloguj”; nagłówki „Zaloguj się”, „Dodaj trening”, „Treningi” (`research.md` → Code References).
- Błąd logowania: `role="alert"` z „Nieprawidłowy e-mail lub hasło.” (`src/lib/auth-errors.ts:9`); walidacja klienta: „Podaj adres e-mail”, „Podaj hasło” (`src/components/auth/SignInForm.tsx`).
- Pole daty treningu `type="date"` (`src/components/workouts/WorkoutForm.tsx`).
- Lokalnie potwierdzanie e-maila wyłączone (`supabase/config.toml:209`) — konto działa od razu.
- Procedura lokalna z lessons.md: `.dev.vars` na lokalny Supabase **przed** buildem, własny port (nie 4321), zatrzymywanie własnego PID.

## What We're NOT Doing

- Zmian w kodzie aplikacji, formularzach ani etykietach.
- E2E dla `next`, wylogowania, kodów `?error=` i walidacji serwera (pokryte unit + smoke).
- Powtarzania scenariusza HTTP fazy 1 w przeglądarce (85 „Gotowy”).
- Testów wizualnych/screenshotów i Vision (M3L4: DOM domyślnie).
- Osobnego joba `e2e` w CI i zmian w rulesecie.
- Bezpiecznika dla `scripts/smoke.mjs` i hooków (faza 4 planu testów).

## Implementation Approach

Fazy 1–3 realizują skille M3L4 (`/10x-e2e-setup`, potem `/10x-e2e` per ryzyko) — plan wyznacza ich zakres, wyrocznie i ograniczenia. Stan danych przez API (`request` z nagłówkiem `Origin`, jak scenariusz), akcja pod testem przez UI. Każdy test zapisujący dane ma własne konto z unikalnym e-mailem (sufiks czasu). Wyrocznie: teksty z listy dozwolonych (kontrakt UI) i wynik wyliczony ręcznie z PRD + decyzji F1.

## Critical Implementation Details

- **Cel i baza**: `webServer` w configu buduje i uruchamia preview na wolnym porcie (nie 4321) z `reuseExistingServer: false` lokalnie; przed buildem `.dev.vars` musi wskazywać lokalny Supabase. Config na starcie sprawdza `.dev.vars` (jak `scripts/readiness-scenario.mjs`) i przerywa, gdy Supabase nie jest lokalny.
- **CSRF / Origin**: zapisy przez `request` (seed danych) muszą wysyłać `Origin` równy `baseURL` — Astro odrzuca formularze bez zgodnego Origin (smoke ustawia go jawnie).
- **Daty względem „dziś” Warsaw** w danych testu #1 (kalendarzowo, jak poprawiony scenariusz) — inaczej zmiana czasu przesuwa tydzień.
- **Locatory**: tylko `getByRole`/`getByLabel`/`getByText`; `getByLabel("Hasło", { exact: true })`; bez `waitForTimeout` (czekanie na `toBeVisible`/`waitForURL`).

## Phase 1: Setup e2e

### Overview

Jednorazowe przygotowanie Playwrighta przez `/10x-e2e-setup`, z testem bazowym dla szczęśliwej ścieżki #4.

### Changes Required:

#### 1. Zależność i polecenie

**File**: `package.json`

**Intent**: Playwright jako zależność deweloperska i polecenie uruchomienia.

**Contract**: `@playwright/test` w `devDependencies`; `"test:e2e": "playwright test"`; poza `build:gated` (wymaga Supabase i przeglądarki).

#### 2. Konfiguracja

**File**: `playwright.config.ts` (nowy)

**Intent**: Testy na zbudowanej aplikacji z lokalnym Supabase, bez możliwości trafienia w produkcję.

**Contract**: `testDir` (np. `e2e/`); `webServer` = build + `preview` na wolnym porcie (domyślnie 4399, nadpisywalny zmienną), `baseURL` z tego portu; bezpiecznik na starcie (host `baseURL` lokalny, `SUPABASE_URL` w `.dev.vars` lokalny); projekt `setup` + projekt `chromium` zależny od niego z `storageState`; trace i screenshot przy błędzie; `.gitignore` dla `playwright/.auth/`, `test-results/`, `playwright-report/`.

#### 3. Setup logowania i test bazowy

**File**: `e2e/auth.setup.ts`, `e2e/<seed>.spec.ts` (nowe)

**Intent**: Szczęśliwa ścieżka #4 przez oba formularze. Regresja: zmieniona nazwa pola, zepsuty `action`, brak hydratacji blokujący wysyłkę.

**Contract**: setup: `/auth/signup` → wypełnienie „E-mail”, „Hasło” (exact), „Powtórz hasło” unikalnym kontem → przycisk rejestracji → potwierdzenie; `/auth/signin` → „E-mail”, „Hasło” (exact) → „Zaloguj się” → `waitForURL('/workouts')` → zapis `storageState`. Seed: z `storageState` wejście na `/workouts` → nagłówek „Treningi” widoczny.

#### 4. Dokument stosu

**File**: `context/foundation/test-stack.md` (nowy, tworzony przez skill)

**Intent**: Zapis decyzji stosu e2e (port, webServer, auth, uruchamianie, bezpiecznik) dla kolejnych `/10x-e2e`.

**Contract**: Format wg `/10x-e2e-setup`.

### Success Criteria:

#### Automated Verification:

- E2E przechodzą lokalnie (lokalny Supabase, `.dev.vars` wg lessons.md): `npm run test:e2e`
- Lint przechodzi: `npm run lint`
- Bezpiecznik działa: przy `.dev.vars` wskazującym Supabase spoza localhost `npm run test:e2e` kończy się błędem przed uruchomieniem serwera

#### Manual Verification:

- Test bazowy łapie regresję: po tymczasowej zmianie `id` pola e-mail w `SignInForm` (inna nazwa pola w POST) setup pada; zmiana wycofana

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 2.

---

## Phase 2: Ryzyko #4 — błędy formularza logowania

### Overview

Przez `/10x-e2e`: błąd serwera i walidacja klienta w przeglądarce.

### Changes Required:

#### 1. Testy logowania

**File**: `e2e/signin.spec.ts` (nowy)

**Intent**: Dowieść, że błąd logowania dociera do biegacza z listy dozwolonych, a wyspa formularza działa w przeglądarce. Regresja: alert znika lub pokazuje inny tekst; walidacja klienta nie działa (brak hydratacji) albo blokuje poprawną wysyłkę.

**Contract**: bez `storageState` (niezalogowany). (a) istniejące konto z setupu + złe hasło → `getByRole('alert')` z „Nieprawidłowy e-mail lub hasło.”, URL `/auth/signin?error=invalid_credentials`. (b) puste pola → „Podaj adres e-mail” i „Podaj hasło” widoczne, URL bez zmian (brak wysyłki). Wyrocznia: teksty z `src/lib/auth-errors.ts` i walidacji `SignInForm` jako kontrakt UI.

### Success Criteria:

#### Automated Verification:

- E2E przechodzą lokalnie: `npm run test:e2e`
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Test łapie regresję: po tymczasowym usunięciu `client:load` z `SignInForm` w `src/pages/auth/signin.astro` test pustych pól pada; zmiana wycofana

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 3.

---

## Phase 3: Ryzyko #1 — formularz treningu zmienia ocenę

### Overview

Przez `/10x-e2e`: jeden trening dodany w przeglądarce zmienia ocenę na wyliczoną z PRD.

### Changes Required:

#### 1. Test oceny

**File**: `e2e/readiness.spec.ts` (nowy)

**Intent**: Dowieść, że dane z formularza docierają do oceny. Regresja: formularz treningu wysyła złe pola lub daty, lista/ocena nie widzi nowego treningu.

**Contract**: własne konto (unikalny e-mail; rejestracja i logowanie przez API lub formularz). Seed przez API (`Origin` = `baseURL`): bieg płaski 100 km, 0 m, data dziś + 100 dni; treningi 10 km / 0 m z datami dziś, dziś−7, dziś−14 (Warsaw, kalendarzowo). `/target-race` → „Za mało danych”. Przez UI `/workouts/new`: „Data” = dziś−21, „Dystans (km)” = 10, „Przewyższenie (m)” = 0 → „Zapisz trening” → `/workouts`. `/target-race` → wynik **46/100** i „Niegotowy”. Wyrocznia w komentarzu testu (PRD + F1): poziom 50% (≥ 12 tyg.), najdłuższy 10/25 × 30 = 12,00; objętość (4 tygodnie po 10 km) 10/35 × 30 = 8,57; przewyższenie (bieg płaski) 25; regularność (0 tygodni z ≥ 3 treningami) 0 → 45,57 → 46, kategoria 0–49 „Niegotowy”.

### Success Criteria:

#### Automated Verification:

- E2E przechodzą lokalnie: `npm run test:e2e`
- Lint przechodzi: `npm run lint`

#### Manual Verification:

- Test łapie regresję: po tymczasowej zmianie `id` pola dystansu w `WorkoutForm` (inna nazwa pola w POST) test pada; zmiana wycofana

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 4.

---

## Phase 4: CI

### Overview

E2E w jobie `smoke` przy każdym PR i pushu na `main`.

### Changes Required:

#### 1. Kroki w workflow

**File**: `.github/workflows/ci.yml`

**Intent**: Czerwone e2e blokują merge (ruleset wymaga `smoke`).

**Contract**: W jobie `smoke` po „Configure secrets for build and preview” (`.dev.vars` lokalny): instalacja Chromium (`npx playwright install --with-deps chromium`) i `npm run test:e2e`; port e2e różny od 4321 używanego przez krok smoke/scenariusz. Raport/trace jako artefakt przy błędzie.

### Success Criteria:

#### Automated Verification:

- Job `smoke` w PR jest zielony
- Job `ci` w PR jest zielony

#### Manual Verification:

- W logu joba `smoke` krok e2e pokazuje wszystkie testy jako passed

**Implementation Note**: Po automatycznej weryfikacji zatrzymaj się na ręczne potwierdzenie przed fazą 5.

---

## Phase 5: Cookbook

### Overview

Uzupełnić §6.4 i §6.6 `context/foundation/test-plan.md`.

### Changes Required:

#### 1. Sekcje §6.4, §6.6

**File**: `context/foundation/test-plan.md`

**Intent**: Następny autor e2e wie, kiedy e2e ma sens i jak go napisać.

**Contract**: §6.4 — kiedy e2e (tylko granica przeglądarka ↔ trasa, czego nie łapią unit/SQL/HTTP), `npm run test:e2e`, wzorce: stan przez API z `Origin`, akcja przez UI, własne konto dla testów zapisujących, `getByLabel` z `exact`, wyrocznia z PRD, dowód przez zmianę `id` pola / usunięcie `client:load`; wskazanie `context/foundation/test-stack.md` i skilli `/10x-e2e`. §6.6 — notatka z fazy 3. Bez bloków kodu.

### Success Criteria:

#### Automated Verification:

- Format dokumentu poprawny: `npx prettier --check context/foundation/test-plan.md`

#### Manual Verification:

- §6.4 bez „TBD”, opis wskazuje istniejące pliki

---

**Nota po implementacji (impl-review F4)**: testy leżą w `tests/e2e/` (domyślny katalog `/10x-e2e-setup`), a nie `e2e/`; faza 2 to dwa pliki (`signin-wrong-password.spec.ts`, `signin-empty-fields.spec.ts` — reguła „jeden test na plik” z `/10x-e2e`) zamiast `signin.spec.ts`; faza 3 to `readiness-form.spec.ts`. Test złego hasła zakłada własne konto (izolacja) zamiast konta z setupu. Krok CI `npx astro preview stop` dodany po błędzie w CI (jeden preview Astro naraz). `reuseExistingServer` ustawione na `false` po impl-review F2, zgodnie z planem.

## Testing Strategy

### Unit Tests:

- Bez zmian.

### Integration Tests:

- E2E (Playwright): setup przez formularze rejestracji i logowania + test bazowy; złe hasło; puste pola; formularz treningu → „Za mało danych” → 46 „Niegotowy”.

### Manual Testing Steps:

1. Próby mutacji: zmiana `id` pola e-mail, usunięcie `client:load`, zmiana `id` pola dystansu — każda czerwona, każda wycofana
2. Log joba `smoke` w PR

## Performance Considerations

Build + preview + ~4 testy w Chromium — około minuty lokalnie; w CI dochodzi instalacja przeglądarki.

## Migration Notes

Nie dotyczy.

## References

- Research: `context/changes/testing-browser-critical-paths/research.md`
- Plan testów: `context/foundation/test-plan.md` §2 (#4, #1), §3 faza 3
- Zasady M3L4: `CLAUDE.md` (blok 10x-cli), skille `/10x-e2e-setup`, `/10x-e2e`
- Wzorzec bezpiecznika i dat: `scripts/readiness-scenario.mjs`
- Decyzja F1: `context/archive/2026-11-25-readiness-score/reviews/impl-review.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Setup e2e

#### Automated

- [x] 1.1 E2E przechodzą lokalnie (lokalny Supabase, `.dev.vars` wg lessons.md): `npm run test:e2e` — 0884dac
- [x] 1.2 Lint przechodzi: `npm run lint` — 0884dac
- [x] 1.3 Bezpiecznik: przy `.dev.vars` wskazującym Supabase spoza localhost `npm run test:e2e` kończy się błędem przed uruchomieniem serwera — 0884dac

#### Manual

- [x] 1.4 Test bazowy łapie zmianę `id` pola e-mail w `SignInForm`; zmiana wycofana — 0884dac

### Phase 2: Ryzyko #4 — błędy formularza logowania

#### Automated

- [x] 2.1 E2E przechodzą lokalnie: `npm run test:e2e` — 97ad33d
- [x] 2.2 Lint przechodzi: `npm run lint` — 97ad33d

#### Manual

- [x] 2.3 Test pustych pól łapie usunięcie `client:load` z `SignInForm`; zmiana wycofana — 97ad33d

### Phase 3: Ryzyko #1 — formularz treningu zmienia ocenę

#### Automated

- [x] 3.1 E2E przechodzą lokalnie: `npm run test:e2e` — 863a9f6
- [x] 3.2 Lint przechodzi: `npm run lint` — 863a9f6

#### Manual

- [x] 3.3 Test łapie zmianę `id` pola dystansu w `WorkoutForm`; zmiana wycofana — 863a9f6

### Phase 4: CI

#### Automated

- [x] 4.1 Job `smoke` w PR jest zielony — 3b19e3a
- [x] 4.2 Job `ci` w PR jest zielony — 3b19e3a

#### Manual

- [x] 4.3 W logu joba `smoke` krok e2e pokazuje wszystkie testy jako passed — 3b19e3a

### Phase 5: Cookbook

#### Automated

- [x] 5.1 Format dokumentu poprawny: `npx prettier --check context/foundation/test-plan.md` — c97a119

#### Manual

- [x] 5.2 §6.4 bez „TBD”, opis wskazuje istniejące pliki — c97a119
