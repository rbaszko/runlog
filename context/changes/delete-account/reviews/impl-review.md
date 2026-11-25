<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Usunięcie konta (S-06)

- **Plan**: context/changes/delete-account/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-25
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 5 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | WARNING |
| Success Criteria    | PASS    |

Evidence (HEAD 03e1765): `npm test` 137/137, `npm run lint:ui` 31 files clean, `npm run build:gated` exit 0; full local smoke 58/58 (wrong e-mail, deletion, no re-login, /account anon + signed-in, notice on /). Manual 1.5, 1.6, 2.6–2.8 confirmed by the human in-session. Drift review: every planned item MATCH; disclosed adaptations only; nothing from "What We're NOT Doing" violated.

Verified without findings: function has no arguments, `security definer`, `search_path = ''`, `execute` revoked from `public, anon` and granted to `authenticated` (checked in DB: anon=false, authenticated=true); `auth.uid()` null deletes nothing; Astro `checkOrigin` default on (CSRF); route checks `locals.user` and server-side `user.email`, fixed redirect targets; middleware `getUser()` treats a deleted user's JWT as signed out; `?notice=`/`?error=` allowlists with `Object.hasOwn`; `border-current/30` valid in Tailwind 4 and existing spinners unchanged.

Dismissed reviewer claims: `Welcome.astro` missing from `GUARDED_FILES` (it is listed, `scripts/check-ui-literals.mjs:25`); notice spoofable for a signed-in user (`/` redirects signed-in users before reading `?notice=`).

Pre-merge reminder (from plan): `npx supabase db push --linked` of `20261125130000_delete_own_account.sql`, with human approval, before merge.

## Findings

### F1 — Bez JS usunięcie konta jest niemożliwe, a komentarz mówi co innego

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/account/DeleteAccountForm.tsx:17, src/components/hooks/useDeleteAccountForm.ts
- **Detail**: Wyspa renderuje się na serwerze z pustym polem, więc HTML ma `<button disabled>`. Bez JS (lub przed hydracją) przycisk się nie da kliknąć ani wysłać Enterem; tekst wpisany przed hydracją nie trafia do stanu. Komentarz twierdzi „Bez JS przycisk działa, ale serwer i tak odrzuci…”. Serwer nadal sprawdza e-mail, więc to nie jest luka bezpieczeństwa.
- **Fix A ⭐ Recommended**: Popraw komentarz na „wymaga JS” i dopisz to do addendum planu
  - Strength: Spójne z `DeleteWorkoutButton` (S-04), który świadomie wymaga JS; zero zmian zachowania.
  - Tradeoff: Biegacz bez JS nie usunie konta (aplikacja i tak jest wyspowa).
  - Confidence: HIGH — ta sama decyzja zapadła w S-04.
  - Blind spot: Nie sprawdzono, jak częsty jest brak JS u biegaczy (MVP, mała skala).
- **Fix B**: Przycisk aktywny w HTML z serwera, blokowany dopiero po hydracji (flaga `hydrated` z `useEffect`)
  - Strength: Działa bez JS; serwer odrzuca zły e-mail (`emailMismatch`).
  - Tradeoff: Krótkie mignięcie stanu aktywnego przed hydracją; więcej logiki w hooku.
  - Confidence: MEDIUM — wzorzec znany, ale nowy w tym repo.
  - Blind spot: Nie sprawdzono wpływu na zrzuty i smoke (`bodyIncludes` na `disabled`).
- **Decision**: FIXED via Fix A (komentarz „wymaga JS” + addendum F1 w plan.md)

### F2 — Komentarz o `signOut({ scope: "local" })` jest nieścisły; możliwe pozostawione ciasteczka

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/api/account/delete.ts:48-55
- **Detail**: auth-js `_signOut` (GoTrueClient.js:3427-3449) zawsze woła `POST /logout?scope=local`; 401/403/404 są ignorowane i ciasteczka czyszczone. Ale przy błędzie sesji innym niż „brak sesji” (np. odświeżenie z tokenem usuniętym kaskadą) wraca bez czyszczenia — ciasteczka zostają, a trasa i tak pokazuje sukces. Skutek mały: middleware `getUser()` traktuje taką sesję jak wylogowaną.
- **Fix**: Popraw komentarz; przy `signOutError` usuń ciasteczka `sb-*` jawnie przez `context.cookies.delete` przed przekierowaniem.
- **Decision**: FIXED (komentarz zgodny z auth-js; przy signOutError jawne usunięcie ciasteczek sb-*)

### F3 — Funkcja zwraca `void`, więc „0 usuniętych wierszy” wygląda jak sukces

- **Severity**: 💡 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261125130000_delete_own_account.sql:11-18
- **Detail**: Gdy nic nie zostało usunięte (np. podwójne wysłanie, konto już usunięte), trasa i tak pokazuje `accountDeleted`. W praktyce taki stan i tak oznacza „konta nie ma”, ale `deleteWorkout` (S-04) zwraca `boolean` i trasa rozróżnia przypadki.
- **Fix**: Zaakceptuj — „konta nie ma” to dla biegacza właściwy wynik, a zmiana wymagałaby edycji migracji (jeszcze nie na produkcji) albo nowej migracji.
- **Decision**: ACCEPTED — „konta nie ma” to właściwy wynik dla biegacza; migracja bez zmian

### F4 — Funkcja dostępna jako RPC PostgREST bez potwierdzenia e-mailem

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/migrations/20261125130000_delete_own_account.sql
- **Detail**: Każda sesja `authenticated` może wywołać `POST /rest/v1/rpc/delete_own_account` bez wpisywania e-maila — potwierdzenie to ochrona UX, nie bariera. Skradziona sesja i tak może skasować dane przez RLS, więc dla MVP akceptowalne. Linter Supabase może oznaczyć `security definer` w schemacie `public`. Konto bez e-maila (OAuth/telefon w przyszłości) nie da się usunąć przez obecną trasę.
- **Fix**: Zapisz jako zaakceptowane ryzyko w addendum planu (z notą o kontach bez e-maila).
- **Decision**: FIXED (addendum F4 w plan.md: przyjęte ryzyko RPC + konta bez e-maila)

### F5 — Błąd `emailMismatch` niepowiązany z polem; odblokowanie przycisku nieogłaszane

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/account/DeleteAccountForm.tsx, src/components/auth/FormField.tsx:63-64
- **Detail**: Podpowiedź jest podpięta przez `aria-describedby`, ale przy `?error=emailMismatch` pole nie dostaje `aria-invalid` ani powiązania z komunikatem (`ServerError` z `role="alert"` stoi osobno). Odblokowanie przycisku nie jest ogłaszane czytnikowi.
- **Fix**: Przekaż `emailMismatch` jako `error` do `FormField` (`aria-invalid` + `aria-describedby`), resztę błędów zostaw w `ServerError`.
- **Decision**: FIXED (emailMismatch jako błąd pola: aria-invalid + aria-describedby, znika przy poprawianiu; deleteFailed w ServerError)

### F6 — Schemat zod w trasie zamiast w `validation/account.ts`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/api/account/delete.ts:13
- **Detail**: `target-race.ts` i `workout.ts` trzymają schemat w module walidacji; tu `deleteAccountSchema` jest w trasie, a `account.ts` eksportuje tylko `emailMatches` i mapę błędów.
- **Fix**: Przenieś schemat do `src/lib/validation/account.ts` i importuj w trasie.
- **Decision**: FIXED (deleteAccountSchema w src/lib/validation/account.ts)

### F7 — `CLAUDE.md` „Kitchen sink” nie wspomina sekcji konta

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: CLAUDE.md (UI → Kitchen sink)
- **Detail**: Punkt wymienia stany formularza treningu i listy, a `/dev/ui` ma już sekcję „Usunięcie konta” (4 stany + komunikat `accountDeleted`).
- **Fix**: Dopisz do punktu „Kitchen sink” stany `DeleteAccountForm` i komunikat `accountDeleted`.
- **Decision**: FIXED (punkt Kitchen sink w CLAUDE.md wymienia stany DeleteAccountForm i accountDeleted)
