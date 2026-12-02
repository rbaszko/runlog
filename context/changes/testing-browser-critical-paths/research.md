---
date: 2026-12-02T16:02:11Z
researcher: radoslaw.baszko (z agentem Claude Code)
git_commit: dbae330
branch: testing-browser-critical-paths
repository: rbaszko/runlog
topic: "Faza 3 planu testów: krytyczne ścieżki w przeglądarce (ryzyka #4, #1)"
tags: [research, testing, e2e, playwright, auth, forms, test-plan]
status: complete
last_updated: 2026-12-02
last_updated_by: radoslaw.baszko (z agentem Claude Code)
---

# Research: Faza 3 planu testów — krytyczne ścieżki w przeglądarce

**Date**: 2026-12-02T16:02:11Z
**Researcher**: radoslaw.baszko (z agentem Claude Code)
**Git Commit**: dbae330 (branch `testing-browser-critical-paths`, niezacommitowane zmiany tylko w `context/`)
**Repository**: rbaszko/runlog

## Research Question

Ugruntować ryzyka #4 (zmiana formularzy auth psuje logowanie w przeglądarce, niewidoczna dla smoke) i #1 (zły wynik oceny — ścieżka formularz → ocena) z `context/foundation/test-plan.md` §2: co realnie może pęknąć w przeglądarce, czego nie widzą smoke i scenariusz HTTP, jaka jest najtańsza warstwa i czego będzie potrzebował `/10x-e2e-setup`.

## Summary

1. **#4 jest realne i warstwa e2e jest uzasadniona.** Formularze auth to wyspy React (`client:load`) wysyłające natywny POST; nazwy pól pochodzą z `id` (`name={name ?? id}`, `src/components/auth/FormField.tsx`). Smoke i scenariusz wysyłają `email`/`password` bezpośrednio do `/api/auth/*` (`scripts/smoke.mjs:127-144`), więc **nie zauważą** zmiany `id`/`name` pola, `preventDefault` w walidacji klienta, braku hydratacji, zablokowanego przycisku ani zepsutego `action`. Dokładnie to zmienia się najczęściej (hot-spot `src/components/auth` 29 commitów/30d).
2. **#1 w przeglądarce dodaje tylko ścieżkę formularza.** Wynik z danych w bazie dowodzi już scenariusz HTTP fazy 1 (85 „Gotowy”). Nowa wartość e2e: dodanie treningu **przez formularz** (`WorkoutForm`, pola `workoutDate`/`distanceKm`/`elevationGainM`/`duration`) zmienia ocenę widoczną na `/target-race`. Nie należy powtarzać 31 zapisów scenariusza w przeglądarce — dane startowe mogą przyjść przez API (`request`), a przez formularz tylko jeden trening, którego wpływ da się wyliczyć ręcznie z PRD.
3. **Pułapka lokatorów**: przełącznik hasła ma `aria-label` „Pokaż hasło” / „Ukryj hasło” (`src/components/auth/PasswordToggle.tsx:14`), a w rejestracji jest „Powtórz hasło”. `getByLabel("Hasło")` dopasowuje domyślnie fragment bez wielkości liter → niejednoznaczne; trzeba `{ exact: true }`.
4. **Playwright nie istnieje** (brak `playwright.config.*`, katalogu testów, zależności). `/10x-e2e-setup` musi uwzględnić: build + preview (Cloudflare workerd), lokalny Supabase przez `.dev.vars` podmieniony **przed** buildem (lessons.md), własny wolny port, `storageState` z logowania przez formularz, unikalne konta na przebieg, oraz w CI instalację przeglądarki.

## Detailed Findings

### Ryzyko #4 — logowanie przez formularz

**Formularz** (`src/components/auth/SignInForm.tsx`):

- `<form method="POST" action="/api/auth/signin" … onSubmit={handleSubmit} noValidate>`; walidacja klienta (`validate()`) wywołuje `preventDefault` przy błędach („Podaj adres e-mail”, „Podaj poprawny adres e-mail”, „Podaj hasło”, „Hasło jest za długie”), potem `markPending()` (`useSubmitPending`) i natywna nawigacja.
- Pola przez `FormField`: `id="email"` (label „E-mail”, `type="email"`), `id="password"` (label „Hasło”, `type` przełączany przez `PasswordToggle`); `name` = `id` (`src/components/auth/FormField.tsx`, `name={name ?? id}`), etykieta `<Label htmlFor={id}>` → dostępne przez `getByLabel`.
- Przycisk: `SubmitButton` — tekst „Zaloguj się”, w trakcie „Logowanie...” i `disabled` (`src/components/auth/SubmitButton.tsx`).
- Błąd serwera: `ServerError` z `role="alert"` (`src/components/auth/ServerError.tsx`); dla złego hasła tekst „Nieprawidłowy e-mail lub hasło.” (`src/lib/auth-errors.ts:9`, kod `invalid_credentials`).
- Strona: `src/pages/auth/signin.astro:14` — `<SignInForm … client:load />`, nagłówek „Zaloguj się” (`AuthLayout`).
- Rejestracja analogicznie: `src/components/auth/SignUpForm.tsx` (pola `email`, `password`, `confirmPassword` „Powtórz hasło”, przycisk z `pendingText` „Zakładanie konta...”), `src/pages/auth/signup.astro:14` `client:load`.
- Wylogowanie: zwykły formularz w `src/components/Topbar.astro:21-24` (przycisk „Wyloguj”).

**Co pokrywa smoke** (`scripts/smoke.mjs`): logowanie poprawne/złe/niepoprawne dane, powrót `next`, zewnętrzny `next` — wszystko przez bezpośredni POST do API (127-161). Kontrakt „formularz wysyła pola, które trasa czyta” nie ma testu.

**Czego e2e realnie dowodzi** (kandydaci, nie decyzje):

- poprawne dane w formularzu → `/workouts` (nagłówek „Treningi”);
- złe hasło → `role="alert"` z „Nieprawidłowy e-mail lub hasło.”, URL `/auth/signin?error=invalid_credentials`;
- puste pola → komunikaty walidacji klienta bez wysyłki (dowód hydratacji wyspy).

**Wskazówka planu — weryfikacja**: „must challenge: smoke passes, so sign-in works” — **potwierdzona** (smoke omija formularz). „Avoid e2e for cases integration already catches” — **potwierdzona**: kody błędów, `next`, walidacja serwera są pokryte unit/smoke; e2e tylko dla kontraktu formularz ↔ trasa i hydratacji.

### Ryzyko #1 — formularz treningu → ocena

- `src/components/workouts/WorkoutForm.tsx`: POST na `action` (domyślnie `/api/workouts`), pola `workoutDate` („Data”, `type="date"`), `distanceKm` („Dystans (km)”), `elevationGainM` („Przewyższenie (m)”), `duration` („Czas (opcjonalnie, h:mm:ss)”); przycisk „Zapisz trening” (edycja: „Zapisz zmiany”), w trakcie „Zapisywanie...”. Strona `src/pages/workouts/new.astro:23` `client:load`, nagłówek „Dodaj trening”.
- Bieg: `src/components/target-race/TargetRaceForm.tsx` (pola „Nazwa biegu (opcjonalnie)”, „Data biegu”, „Dystans (km)”, „Przewyższenie (m)”; przycisk „Zapisz bieg docelowy”), `src/pages/target-race/edit.astro:71`.
- Ocena: `ReadinessCard` (wynik `N/100`, kategoria w `Badge`, komunikat „Za mało danych”) — sprawdzone w fazie 1.
- **Pokrycie**: scenariusz HTTP fazy 1 (`scripts/readiness-scenario.mjs`) dowodzi „dane w bazie → wynik 85” — ale dane wchodzą przez API, nie formularz. Unit `readiness.test.ts` pokrywa regułę.

**Wskazówka planu — weryfikacja**: „challenge: the HTTP scenario already proves it” — **częściowo**: dowodzi wyniku, nie formularza. „Avoid duplicating the phase-1 scenario” — **potwierdzona**: e2e powinien ustawić stan przez API (bieg + treningi) i przez formularz dodać tylko trening, który zmienia ocenę w sposób wyliczalny z PRD (np. przejście „Za mało danych” → wynik po 4. tygodniu danych, albo zmiana najdłuższego treningu). Konkretną wyrocznię liczy plan.

### Co musi zapewnić `/10x-e2e-setup`

- **Serwer**: `npm run build` + `npm run preview -- --port <wolny>` (Astro + `@astrojs/cloudflare`, workerd). Port 4321 zwykle zajęty przez `npm run dev` człowieka (lessons.md) — nie używać.
- **Baza**: lokalny Supabase (`npx supabase start`); `.dev.vars` musi wskazywać lokalny Supabase **przed** buildem (build kopiuje go do `dist/server/.dev.vars`, lessons.md). W CI job `smoke` już robi `cp .env .dev.vars` z lokalnym Supabase. Lokalnie potwierdzanie e-maila wyłączone (`supabase/config.toml:209`) — konto działa od razu.
- **Logowanie**: projekt `setup` logujący przez formularz i zapisujący `storageState` — sam w sobie pokrywa szczęśliwą ścieżkę #4; konto testowe zakładane w setupie (unikalny e-mail na przebieg), bez sprzątania (lokalna baza efemeryczna; w CI niszczona `supabase stop --no-backup`).
- **Bezpiecznik**: jak w `scripts/readiness-scenario.mjs` — odmowa, gdy `baseURL` nie jest lokalny lub `.dev.vars` wskazuje Supabase spoza localhost (testy e2e zapisują dane).
- **CI**: instalacja przeglądarki (Chromium) w jobie z lokalnym Supabase; job `smoke` ma już Supabase i build.
- **Locatory** (CLAUDE.md M3L4): `getByRole`/`getByLabel` z `exact: true` dla „Hasło”; bez CSS/XPath; bez `waitForTimeout`.

## Code References

- `src/components/auth/SignInForm.tsx` — formularz logowania, walidacja klienta, `action`
- `src/components/auth/SignUpForm.tsx` — rejestracja (`confirmPassword`)
- `src/components/auth/FormField.tsx` — `name = id`, `Label htmlFor`, `aria-invalid`, `aria-describedby`
- `src/components/auth/PasswordToggle.tsx:14` — `aria-label` „Pokaż hasło”/„Ukryj hasło”
- `src/components/auth/SubmitButton.tsx` — tekst, `pendingText`, `disabled`
- `src/components/auth/ServerError.tsx` — `role="alert"`
- `src/components/hooks/useSubmitPending.ts` — stan wysyłki (natywny POST)
- `src/lib/auth-errors.ts:9` — „Nieprawidłowy e-mail lub hasło.”
- `src/pages/auth/signin.astro:14`, `src/pages/auth/signup.astro:14`, `src/pages/workouts/new.astro:23`, `src/pages/target-race/edit.astro:71` — wyspy `client:load`
- `src/components/workouts/WorkoutForm.tsx`, `src/components/target-race/TargetRaceForm.tsx` — pola i przyciski
- `src/components/Topbar.astro:21-24` — „Wyloguj”
- `scripts/smoke.mjs:124-161` — auth przez API (omija formularz)
- `scripts/readiness-scenario.mjs` — wzorzec bezpiecznika i danych względem „dziś” Warsaw

## Architecture Insights

- **Granica, której nie widzi żaden obecny test**: wyspa React ↔ natywny POST ↔ trasa API. Unit testuje schematy, smoke trasy, scenariusz dane → stronę; nikt nie wykonuje JS formularza w przeglądarce.
- **Najtańsze e2e = mało testów**: setup (logowanie przez formularz) + 2–3 testy: zły login, walidacja klienta / hydratacja, formularz treningu → zmiana oceny. Reszta zostaje na niższych warstwach (test-plan §1, cost × signal).
- **Stan przez API, akcja przez UI**: przygotowanie danych `request.post` (jak scenariusz), formularz tylko dla akcji pod testem — szybciej i bez duplikowania fazy 1.

## Historical Context (from prior changes)

- `context/archive/2026-11-25-ui-auth/` — formularze auth po polsku, `FormField`/`SubmitButton`/`ServerError`, kody `?error=`.
- `context/archive/2026-11-25-protected-pages-return/` — powrót `next` (pokryty unit + smoke).
- `context/archive/2026-12-02-testing-readiness-data-to-score/` — scenariusz HTTP i bezpiecznik localhost/`.dev.vars`.
- `context/foundation/lessons.md` — lokalny pełny smoke: `.dev.vars` przed buildem, własny port, zatrzymywanie własnego PID.

## Related Research

- `context/archive/2026-12-02-testing-readiness-data-to-score/research.md` — ścieżka dane → ocena.

## Open Questions

- **Wyrocznia #1 przez formularz**: który pojedynczy trening dodać i jaki wynik/komunikat oczekiwać (wyliczenie z PRD) — decyzja `/10x-plan`.
- **Miejsce e2e w CI**: krok w jobie `smoke` (Supabase i build już są) czy osobny job (wymaga dopisania do rulesetu) — decyzja `/10x-plan`.
