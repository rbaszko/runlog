# Usunięcie konta (S-06): plan implementacji

## Overview

Zalogowany biegacz usuwa swoje konto na nowej stronie `/account`, potwierdzając decyzję wpisaniem własnego adresu e-mail. Funkcja SQL `delete_own_account()` usuwa go z `auth.users`, kaskada w bazie usuwa wszystkie jego treningi i bieg docelowy, sesja jest czyszczona, a biegacz trafia na `/` z komunikatem „Konto i wszystkie dane zostały usunięte.” (FR-012, must-have).

## Current State Analysis

- **Kaskady gotowe:** `workouts.user_id` i `target_races.user_id` mają `references auth.users (id) on delete cascade` — celowo pod S-06 (`supabase/migrations/20261123133226_create_workouts.sql:11`, `supabase/migrations/20261124145154_create_target_races.sql:13`). Usunięcie wiersza w `auth.users` usuwa wszystkie dane biegacza.
- **Tylko klucz publiczny:** `src/lib/supabase.ts` tworzy klient SSR na `SUPABASE_URL` + `SUPABASE_KEY` (zapytania jako rola `authenticated`); w runtime nie ma klucza administratora i dotychczasowe plany świadomie go unikały (`context/archive/2026-11-23-log-workouts/plan.md:13`).
- **Sprawdzone lokalnie (transakcja wycofana):** funkcja `security definer` z `set search_path = ''`, `grant execute` tylko dla `authenticated`, treść `delete from auth.users where id = (select auth.uid())` — wywołana jako `authenticated` usunęła użytkownika, 8 treningów i bieg docelowy.
- **Brak miejsca w UI:** `src/components/Topbar.astro` ma „Treningi”, „Bieg docelowy”, „Wyloguj”; nie ma strony konta. `PROTECTED_ROUTES` (`src/lib/routes.ts:11`) = `/workouts`, `/target-race`.
- **Wzorce do reużycia:** `?notice=` z białej listy (`src/lib/notices.ts`, `WorkoutNotice.astro`), kody `?error=` (`src/lib/validation/target-race.ts`: `*_ERRORS`, `Object.hasOwn`, `*ErrorMessage`), natywny POST + `useSubmitPending` + `SubmitButton`, `FormField`, `ServerError`, wylogowanie `src/pages/api/auth/signout.ts`.
- **Strona główna:** `src/pages/index.astro` renderuje `Welcome.astro`, zalogowanego przekierowuje na `/workouts`.

## Desired End State

- Migracja dodaje `public.delete_own_account()` (bez argumentów, `security definer`, `search_path = ''`, `execute` tylko dla `authenticated`).
- `POST /api/account/delete` sprawdza sesję i zgodność wpisanego e-maila z `locals.user.email`, woła `rpc("delete_own_account")`, czyści sesję lokalnie i przekierowuje na `/?notice=accountDeleted`.
- `/account` (chroniona): e-mail biegacza i sekcja „Usuń konto” — pole „Wpisz swój e-mail, aby potwierdzić”, przycisk `destructive` aktywny dopiero po zgodności.
- Link „Konto” w Topbarze; powrót po logowaniu na `/account` działa (`PROTECTED_ROUTES`).
- Po usunięciu: `/` pokazuje komunikat sukcesu; ponowne logowanie tymi danymi kończy się `invalid_credentials`; dane biegacza nie istnieją.

### Key Discoveries:

- `on delete cascade` już jest — żadnych zmian w tabelach domenowych (`20261123133226_create_workouts.sql:11`, `20261124145154_create_target_races.sql:13`).
- Wzorzec białej listy komunikatów: `src/lib/notices.ts` (`Object.hasOwn`, test prototypu w `src/lib/notices.test.ts`).
- Wzorzec kodów błędów: `src/lib/validation/target-race.ts:33-60`.
- Kontrakt powrotu po logowaniu: nowa chroniona strona = wpis w `PROTECTED_ROUTES` (`src/lib/routes.ts:7-11`, `CLAUDE.md`).

### Decyzje (ustalone w planowaniu)

- **Mechanizm:** funkcja SQL `security definer` + `supabase.rpc`, bez klucza administratora w Workerze.
- **Potwierdzenie:** wpisanie własnego e-maila (porównanie bez wielkości liter i spacji na brzegach), sprawdzane w przeglądarce i na serwerze.
- **Miejsce:** nowa strona `/account` z linkiem „Konto” w Topbarze.
- **Po usunięciu:** wylogowanie i `/` z `?notice=accountDeleted` („Konto i wszystkie dane zostały usunięte.”).

## What We're NOT Doing

- Klucza administratora (`service_role` / secret key) w runtime ani `auth.admin.deleteUser`.
- Ponownego podania hasła, maila z potwierdzeniem usunięcia, okresu karencji ani przywracania konta.
- Zmiany e-maila, hasła ani innych ustawień na `/account` (strona ma tylko e-mail i usunięcie).
- Zmian w tabelach `workouts` / `target_races` i ich politykach.
- Eksportu danych przed usunięciem.

## Implementation Approach

Najpierw baza i trasa z testem w smoke (faza 1) — bez UI, sprawdzalne przez smoke i curl, jak w S-04. Potem strona konta, nawigacja i komunikat (faza 2). Obie fazy dotykają tras → lokalny pełny smoke wg `lessons.md`.

## Critical Implementation Details

- **Wylogowanie po usunięciu:** po `rpc` użytkownik już nie istnieje, więc zwykłe `supabase.auth.signOut()` (scope `global`) woła serwer auth z tokenem nieistniejącego konta. Użyj `signOut({ scope: "local" })` — czyści tylko ciasteczka sesji. Błąd wylogowania nie może zamienić udanego usunięcia w komunikat błędu.
- **Wąska funkcja:** bez argumentów (nie da się podać cudzego id), `set search_path = ''` i pełne nazwy (`auth.users`, `auth.uid()`), `revoke execute ... from public, anon` przed `grant ... to authenticated` (domyślnie funkcje są wykonywalne przez `public`). Bez sesji `auth.uid()` jest `null` → nic nie usuwa.
- **Kolejność wdrożenia:** migracja na produkcyjny Supabase (`npx supabase db push --linked`, za zgodą człowieka) **przed merge** — bez funkcji trasa na produkcji zwróci `deleteFailed`.

## Faza 1: Baza i trasa

### Overview

Funkcja usuwająca własne konto, trasa API z potwierdzeniem e-mailem, kody błędów, komunikat po usunięciu i test w smoke.

### Changes Required:

#### 1. Migracja

**File**: `supabase/migrations/<YYYYMMDDHHmmss>_delete_own_account.sql` (nowy)

**Intent**: Pozwolić zalogowanemu biegaczowi usunąć wyłącznie własne konto bez klucza administratora; dane znikają kaskadą.

**Contract**: `create function public.delete_own_account() returns void language sql security definer set search_path = '' as $$ delete from auth.users where id = (select auth.uid()); $$`; `revoke execute on function public.delete_own_account() from public, anon`; `grant execute ... to authenticated`; `comment on function`. Komentarz nagłówka w stylu `create_workouts` (dlaczego `security definer`, dlaczego bez argumentów, kaskada z S-01/S-02).

#### 2. Walidacja i kody błędów

**File**: `src/lib/validation/account.ts` (nowy, + `src/lib/validation/account.test.ts`)

**Intent**: Jedna reguła potwierdzenia dla przeglądarki i serwera; błędy jako klucze z białej listy.

**Contract**: `ACCOUNT_ERRORS` = `emailMismatch` („Wpisany e-mail nie zgadza się z adresem Twojego konta.”), `deleteFailed` („Nie udało się usunąć konta. Spróbuj ponownie.”); `accountErrorMessage(code: string | null): string | null` (nieznany kod → `deleteFailed`, jak `workoutErrorMessage`); `emailMatches(typed: string, accountEmail: string): boolean` (trim + bez wielkości liter; pusty → `false`). Testy: zgodność z inną wielkością liter i spacjami, niezgodność, pusty, nieznany kod, wstrzyknięty tekst, klucze prototypu.

#### 3. Komunikat po usunięciu

**File**: `src/lib/notices.ts`, `src/lib/notices.test.ts`

**Intent**: Biegacz widzi skutek usunięcia; ten sam mechanizm białej listy co po akcjach na treningach.

**Contract**: dodaj `accountNoticeMessage(code: string | null): string | null` z kluczem `accountDeleted` → „Konto i wszystkie dane zostały usunięte.” (osobna mapa od treningów, `Object.hasOwn`); testy jak dla `workoutNoticeMessage`.

#### 4. Trasa API

**File**: `src/pages/api/account/delete.ts` (nowy)

**Intent**: Usunięcie konta przez natywny formularz, z potwierdzeniem i kodami.

**Contract**: `prerender = false`, `POST`; brak `locals.user` → `/auth/signin`; zod: pole `confirmEmail` (string), niezgodne z `locals.user.email` wg `emailMatches` → `/account?error=emailMismatch`; brak klienta Supabase lub błąd `rpc("delete_own_account")` → log + `/account?error=deleteFailed`; sukces → `signOut({ scope: "local" })` (błąd tylko logowany) → `/?notice=accountDeleted`.

#### 5. Smoke

**File**: `scripts/smoke.mjs`

**Contract**: na końcu `writeSteps` (pierwszy biegacz zalogowany, ma bieg docelowy): „delete account rejects a wrong email” → `302 /account?error=emailMismatch` (exact); „delete account removes it” → `302 /?notice=accountDeleted` (exact); „deleted account cannot sign in” → `302 /auth/signin?error=invalid_credentials`; „workouts redirects after account deletion” → `302 /auth/signin…`. Tryb readonly bez zmian.

### Success Criteria:

#### Automated Verification:

- Migracja stosuje się na lokalnym Supabase (`npx supabase migration up --local`) bez błędów
- `npm test` przechodzi (`account.test.ts`, `notices.test.ts`)
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym odrzucenie złego e-maila, usunięcie konta i brak możliwości ponownego logowania

#### Manual Verification:

- Przegląd migracji (brak argumentów, `search_path = ''`, `execute` tylko dla `authenticated`)
- Po smoke w lokalnej bazie nie ma treningów ani biegu docelowego usuniętego konta smoke

**Implementation Note**: Po zielonych kontrolach zatrzymaj się na ręczne potwierdzenie.

---

## Faza 2: Strona konta i komunikaty

### Overview

Strona `/account` z formularzem potwierdzenia, nawigacja, komunikat na stronie głównej, strażnicy UI i reguła dla agentów.

### Changes Required:

#### 1. Ochrona trasy

**File**: `src/lib/routes.ts`, `src/lib/routes.test.ts`

**Intent**: `/account` chroniona, z powrotem po logowaniu (S-05).

**Contract**: `PROTECTED_ROUTES` + `/account`; test `isProtectedPath("/account")` i `safeNextPath("/account")`.

#### 2. Formularz usunięcia

**File**: `src/components/account/DeleteAccountForm.tsx` (nowy), `src/components/hooks/useDeleteAccountForm.ts` (nowy)

**Intent**: Usunięcie nie dzieje się przypadkiem: przycisk aktywny dopiero po wpisaniu własnego e-maila.

**Contract**: props `accountEmail: string`, `serverError?: string | null`; `POST /api/account/delete`; `FormField` „Wpisz swój e-mail, aby potwierdzić” (`id="confirmEmail"`, `type="email"`, `autoComplete="off"`); przycisk `destructive` (pełna szerokość, ikona `Trash2`) „Usuń konto na zawsze”, `disabled` dopóki `emailMatches` jest `false`, `pending` z `useSubmitPending` („Usuwanie konta...”); `ServerError`. Tokeny, bez literałów, tekst po polsku.

#### 3. Strona konta

**File**: `src/pages/account.astro` (nowy)

**Intent**: Miejsce na usunięcie konta, z dala od codziennych ekranów.

**Contract**: `Layout` „Konto — RunLog”, `Topbar`, `Card`; h1 „Konto”; e-mail biegacza; sekcja „Usuń konto” z opisem skutku („Usuniemy konto oraz wszystkie Twoje treningi i bieg docelowy. Tej operacji nie można cofnąć.”) i `DeleteAccountForm` (`client:load`); `?error=` przez `accountErrorMessage`.

#### 4. Nawigacja i strona główna

**File**: `src/components/Topbar.astro`, `src/pages/index.astro`

**Contract**: link „Konto” (`/account`, `text-link`) w `nav` Topbara przed „Wyloguj”; `/` renderuje `WorkoutNotice` z `accountNoticeMessage(?notice=)` nad `Welcome` (tylko dla niezalogowanego, przekierowanie zalogowanego bez zmian). Jeśli nazwa `WorkoutNotice` przestaje pasować, dopuszczalna zmiana nazwy na ogólny `Notice` z aktualizacją importów.

#### 5. Kitchen sink, strażnicy, reguła, smoke

**File**: `src/pages/dev/ui.astro`, `scripts/check-ui-literals.mjs`, `CLAUDE.md`, `scripts/smoke.mjs`, `context/changes/delete-account/screenshots/`

**Contract**: `/dev/ui`: `DeleteAccountForm` (pusty, zgodny e-mail, błąd `emailMismatch`, loading) i komunikat `accountDeleted`; `GUARDED_FILES` + `src/pages/account.astro`, `src/components/account/DeleteAccountForm.tsx`, `src/pages/index.astro`; `CLAUDE.md`: usuwanie konta tylko przez `delete_own_account()` (bez klucza administratora w runtime), potwierdzenie e-mailem, `?notice=accountDeleted`; smoke: „account page renders” (`200`, `bodyIncludes` „Usuń konto”), „account redirects anonymous user” (readonly, `302 /auth/signin?next=%2Faccount`), „home shows account deleted notice” po usunięciu; zrzuty: `/account` (pusty, zgodny, błąd) i `/` z komunikatem (desktop + 375 px).

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi (`routes.test.ts` z `/account`)
- `npm run lint:ui` zgłasza 31 pilnowanych plików
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym strona konta, przekierowanie anonimowego i komunikat na `/`
- Zrzuty zapisane w `context/changes/delete-account/screenshots/`

#### Manual Verification:

- Usunięcie konta z `/account`: przycisk nieaktywny do wpisania właściwego e-maila, po usunięciu `/` z komunikatem, ponowne logowanie się nie udaje
- Obsługa z klawiatury; strona spójna z resztą aplikacji (desktop, 375 px)
- `/?notice=Dowolny%20tekst` nie pokazuje tekstu

**Implementation Note**: Po zielonych kontrolach przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- `emailMatches` (wielkość liter, spacje, pusty), `accountErrorMessage` (znane, nieznane, wstrzyknięte, prototyp), `accountNoticeMessage`, `/account` w `isProtectedPath`/`safeNextPath`.

### Integration Tests:

- Lokalny pełny smoke po każdej fazie (procedura z `lessons.md`): zły e-mail, usunięcie, brak logowania po usunięciu; po deployu tylko readonly smoke na produkcji.

### Manual Testing Steps:

1. Załóż lokalne konto z treningami i biegiem, usuń je z `/account` → komunikat na `/`.
2. Spróbuj zalogować się tymi danymi → „Nieprawidłowy e-mail lub hasło.”
3. Sprawdź w lokalnej bazie, że treningów i biegu tego konta nie ma.

## Performance Considerations

Brak istotnych (jedno usunięcie po kluczu głównym; kaskada na małych tabelach z indeksem po `user_id`).

## Migration Notes

Migracja addytywna (nowa funkcja). Na produkcję `npx supabase db push --linked` za zgodą człowieka **przed merge**. Rollback: `drop function public.delete_own_account()` (nowa migracja).

## References

- Roadmap S-06: `context/foundation/roadmap.md` (`### S-06`)
- PRD: `context/foundation/prd.md` (FR-012)
- Migracje z kaskadą: `supabase/migrations/20261123133226_create_workouts.sql`, `supabase/migrations/20261124145154_create_target_races.sql`
- Wzorce: `src/lib/notices.ts`, `src/lib/validation/target-race.ts`, `src/pages/api/auth/signout.ts`, `context/archive/2026-11-25-edit-delete-workouts/`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Baza i trasa

#### Automated

- [x] 1.1 Migracja stosuje się na lokalnym Supabase bez błędów — f780d8e
- [x] 1.2 `npm test` przechodzi (`account.test.ts`, `notices.test.ts`) — f780d8e
- [x] 1.3 `npm run build:gated` przechodzi — f780d8e
- [x] 1.4 Lokalny pełny smoke przechodzi, w tym zły e-mail, usunięcie konta i brak ponownego logowania — f780d8e

#### Manual

- [x] 1.5 Przegląd migracji (brak argumentów, `search_path = ''`, `execute` tylko dla `authenticated`) — f780d8e
- [x] 1.6 Po smoke w lokalnej bazie nie ma danych usuniętego konta smoke — f780d8e

### Phase 2: Strona konta i komunikaty

#### Automated

- [x] 2.1 `npm test` przechodzi (`routes.test.ts` z `/account`) — 4a69cd2
- [x] 2.2 `npm run lint:ui` zgłasza 31 pilnowanych plików — 4a69cd2
- [x] 2.3 `npm run build:gated` przechodzi — 4a69cd2
- [x] 2.4 Lokalny pełny smoke przechodzi, w tym strona konta, anonimowy i komunikat na `/` — 4a69cd2
- [x] 2.5 Zrzuty zapisane w `context/changes/delete-account/screenshots/` — 4a69cd2

#### Manual

- [x] 2.6 Usunięcie z `/account`: przycisk aktywny po właściwym e-mailu, komunikat na `/`, brak ponownego logowania — 4a69cd2
- [x] 2.7 Obsługa z klawiatury; strona spójna (desktop, 375 px) — 4a69cd2
- [x] 2.8 `/?notice=Dowolny%20tekst` nie pokazuje tekstu — 4a69cd2

> **Addendum (impl-review F1):** formularz usunięcia konta wymaga JS, tak jak `DeleteWorkoutButton` (S-04): HTML z serwera ma zablokowany przycisk (puste pole), więc bez JS konta nie da się usunąć. Serwer i tak sprawdza adres ponownie (`emailMismatch`).
>
> **Addendum (impl-review F4) — przyjęte ryzyko:** `delete_own_account()` jest dostępna jako RPC PostgREST (`POST /rest/v1/rpc/delete_own_account`) dla każdej sesji `authenticated`, bez potwierdzenia e-mailem — potwierdzenie jest ochroną UX, nie barierą. Akceptowalne dla MVP: przejęta sesja i tak może usunąć dane biegacza przez RLS. Linter Supabase może oznaczyć `security definer` w schemacie `public`. Jeśli model zagrożeń urośnie: wymagać ponownego uwierzytelnienia (hasło). Konto bez e-maila (np. przyszłe OAuth/telefon) nie przejdzie obecnej trasy (`!user.email` → `emailMismatch`) — przy dodaniu takiego logowania trzeba zmienić potwierdzenie.
