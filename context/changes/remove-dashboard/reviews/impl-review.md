<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Usunięcie /dashboard i start po zalogowaniu na /workouts

- **Plan**: context/changes/remove-dashboard/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-24
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Kontrole automatyczne powtórzone 2026-11-24: 1.1 (brak `dashboard.astro`), 1.2 (0 odwołań do `/dashboard` w `src/`), 2.1 (`DEFAULT_SIGNED_IN_PATH` wyeksportowany i użyty w `signin.ts` i `index.astro`), `npm run build:gated` (lint, `lint:ui` 12 plików, `astro check` 0 błędów/0 ostrzeżeń, build). Pełny lokalny smoke (1.4, 2.3) nie był powtarzany; przeszedł po obu fazach (22/22, 23/23) z zabezpieczeniami z `lessons.md`, a kod od tamtej pory się nie zmienił. Wiersze Manual mają `[x]` i potwierdzenie człowieka w rozmowie.

Zgodność z planem (recenzent 1): wszystkie pozycje obu faz w MATCH, brak naruszeń „What We're NOT Doing”. Bezpieczeństwo (recenzent 2, czytanie kodu): brak pętli przekierowań między `/` a `/workouts` (ten drugi przekierowuje tylko anonimowych, i to na `/auth/signin`), brak open redirect (stały cel), usunięcie `/dashboard` z `PROTECTED_ROUTES` nie zostawia niechronionej treści, tryb readonly smoke nadal wykonuje wyłącznie anonimowe GET.

## Findings

### F1 — Drugie logowanie w smoke sprawdza tylko prefiks „/”

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:149
- **Detail**: Krok „second runner signs in” nadal oczekuje `location: "/"`. Runner porównuje przez `startsWith` (`smoke.mjs:172-174`), więc każda ścieżka przechodzi i krok nie pilnuje nowego przekierowania na `/workouts`. Pierwsze logowanie zostało zaktualizowane, drugie pominięte. Nowe oczekiwania z tej zmiany (`/workouts` w logowaniu i w „home redirects signed-in user”) też używają `startsWith`, więc przeszłyby np. dla `/workouts/new`.
- **Fix**: Zmienić krok na `location: "/workouts", exactLocation: true` i dodać `exactLocation: true` do dwóch nowych oczekiwań `/workouts`.
- **Decision**: FIXED (2026-11-24: `exactLocation: true` i `/workouts` w obu krokach logowania oraz w „home redirects signed-in user”; lokalny pełny smoke 23/23 z zabezpieczeniami z lessons.md)

### F2 — Krok wylogowania sprawdza tylko prefiks „/”

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: scripts/smoke.mjs:136
- **Detail**: „signout clears session” oczekuje `location: "/"` przez `startsWith`, więc przeszedłby przy dowolnym przekierowaniu. Stan sprzed tej zmiany, ale kontrakt „wylogowanie → `/`” jest teraz istotny, bo `/` zachowuje się inaczej dla zalogowanych.
- **Fix**: Dodać `exactLocation: true`.
- **Decision**: FIXED (2026-11-24: `exactLocation: true` w „signout clears session”; ten sam przebieg smoke)

### F3 — `signin.ts` bez `prerender = false` i walidacji zod

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/api/auth/signin.ts
- **Detail**: Plik dotknięty w tej zmianie nie spełnia twardych reguł `CLAUDE.md` dla tras API: brak `export const prerender = false` i walidacji wejścia zodem (`form.get(...) as string`). Stan sprzed zmiany; działa dzięki `output: "server"`. Dotyczy też `signup.ts` i `signout.ts`.
- **Fix**: Odłożyć do osobnej zmiany porządkującej trasy auth (np. razem z S-05, który i tak zmieni `signin.ts`).
- **Decision**: DEFERRED (2026-11-24: do S-05 `protected-pages-return` albo osobnej zmiany porządkującej trasy auth; zapisane w `follow-ups/review-fixes.md`)

### F4 — Roadmapa w sekcji stanu wyjściowego wspomina `/dashboard`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: context/foundation/roadmap.md:66,69
- **Detail**: Opis stanu projektu („strony `index`, `dashboard`, `auth/*`”, „middleware chroniące `/dashboard`”) jest nieaktualny. To jednak migawka stanu wyjściowego z chwili tworzenia roadmapy (te same linie mówią „shadcn/ui na razie tylko `button`”, „Data: absent”), a nie bieżący opis.
- **Fix**: Zostawić jako zapis historyczny; roadmapę aktualizuje `/10x-roadmap`.
- **Decision**: ACCEPTED (2026-11-24: migawka stanu wyjściowego roadmapy, zapis historyczny)

### F5 — Przekierowanie z `/` bez nagłówków cache

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/index.astro:6-9
- **Detail**: `Astro.redirect` zwraca 302 bez `Cache-Control`. Cloudflare nie cache'uje odpowiedzi Workera bez Cache API, a przeglądarki nie cache'ują 302 bez nagłówków świeżości, więc dziś nie ma ryzyka, że przekierowanie zalogowanego trafi do anonimowego. Ryzyko pojawi się przy dodaniu reguły cache CDN dla `/`.
- **Fix**: Bez zmian teraz; przy ewentualnym cache dla `/` dodać `Cache-Control: private, no-store`.
- **Decision**: ACCEPTED (2026-11-24: brak ryzyka bez reguły cache CDN dla `/`; przy jej dodaniu dodać `Cache-Control: private, no-store`)
