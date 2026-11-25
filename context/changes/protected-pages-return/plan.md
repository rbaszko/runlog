# Powrót na chronioną stronę po logowaniu i spłata długów tras auth (S-05): plan implementacji

## Overview

Niezalogowany biegacz, który wchodzi na chronioną stronę (`/workouts`, `/target-race` i podstrony), trafia na logowanie z bezpiecznym parametrem `?next=` i po zalogowaniu (także przez rejestrację) wraca tam, gdzie chciał. Przy okazji trasy `/api/auth/*` spełniają twarde reguły z `CLAUDE.md` (`prerender = false`, walidacja zod), a `?error=` na czterech stronach jest kodem z białej listy zamiast dowolnego tekstu (luka phishingowa F1 z `ui-auth`).

## Current State Analysis

- `src/middleware.ts:4,18-21`: `PROTECTED_ROUTES = ["/workouts", "/target-race"]`, dopasowanie `startsWith` (łapie też np. `/workoutsX`); niezalogowany → `redirect("/auth/signin")` bez informacji o celu.
- `src/lib/routes.ts`: `DEFAULT_SIGNED_IN_PATH = "/workouts"`; komentarz zapowiada S-05.
- `src/pages/api/auth/signin.ts`: `form.get(...) as string`, brak `prerender = false`, sukces → zawsze `DEFAULT_SIGNED_IN_PATH`; błąd → `?error=<polski tekst z authErrorMessage>`.
- `src/pages/api/auth/signup.ts`: jak wyżej; sukces → `/auth/confirm-email`. `signout.ts`: brak `prerender = false` (nie czyta formularza).
- `src/pages/auth/signin.astro`, `signup.astro`: `Astro.url.searchParams.get("error")` renderowany dosłownie przez `ServerError`. `confirm-email.astro`: link „Przejdź do logowania” / „Wróć do logowania”.
- `src/components/auth/SignInForm.tsx`, `SignUpForm.tsx`: natywny POST na `/api/auth/*`.
- `src/pages/api/workouts.ts:11-35`, `src/pages/api/target-race.ts:11-35`: `?error=<polski tekst>` (pierwszy komunikat zod albo stały); `workouts/new.astro:10`, `target-race/edit.astro:16` renderują go dosłownie.
- Walidacja: `src/lib/validation/workout.ts`, `target-race.ts` — schematy zod 4 z komunikatami w `fail(ctx, "…")`, wspólne dla wysp React i tras.
- `src/lib/auth-errors.ts`: `authErrorMessage(error | null, action)` mapuje `error.code` Supabase.
- Smoke (`scripts/smoke.mjs`): przekierowania anonimowe sprawdzane przedrostkiem `"/auth/signin"` (L78-79, L154); logowanie → dokładnie `/workouts` (L96, L166); błędne hasło → przedrostek `"/auth/signin?error="` (L91); trening z przyszłości → przedrostek `"/workouts/new?error="`; bieg z przeszłości → przedrostek `"/target-race/edit?error="`.
- Vitest działa (`npm test` w `build:gated`).

## Desired End State

- `/workouts`, `/workouts/new`, `/target-race`, `/target-race/edit` (i każda ścieżka pod chronionym segmentem) dla niezalogowanego → `302 /auth/signin?next=<ścieżka+query>`; po zalogowaniu → dokładnie ta ścieżka. `next` spoza białej listy (np. `//evil.example`, `https://…`, `/auth/signout`, `/workoutsX`) → `/workouts`.
- `next` przechodzi: logowanie ↔ rejestracja (linki), rejestracja → potwierdzenie → „Przejdź do logowania”.
- Zalogowany na `/auth/signin` lub `/auth/signup` → zwalidowany `next` albo `/workouts`.
- Trasy `/api/auth/*` mają `export const prerender = false`; signin/signup walidują formularz schematem zod; błędne dane → `?error=invalid_input`.
- `?error=` na `auth/signin`, `auth/signup`, `workouts/new`, `target-race/edit` to kod; strona pokazuje tekst tylko z białej listy, nieznany kod → komunikat ogólny.
- Reguła w `CLAUDE.md`: `?error=` niesie kod, nigdy tekst; powrót tylko przez `safeNextPath`.

### Decyzje (ustalone w planowaniu)

- **Biała lista powrotu:** `next` musi być ścieżką pod chronionym segmentem (ta sama lista co middleware), dopasowanie po segmencie: `path === route` lub zaczyna się od `route + "/"` lub `route + "?"`. Odrzucane: brak wiodącego `/`, `//`, `\`, schemat, znaki kontrolne. Inaczej `DEFAULT_SIGNED_IN_PATH`.
- **Parametry:** `next` = `pathname + search` (bez `#`).
- **Rejestracja:** `next` niesiony linkami logowanie ↔ rejestracja → potwierdzenie → logowanie. Link z maila Supabase poza zakresem.
- **F1:** wszystkie 4 strony z `?error=` na kodach z białej listy.
- **Zalogowany na `/auth/signin|signup`:** przekierowanie do celu.

## What We're NOT Doing

- Zmian w linku z maila potwierdzającego Supabase (szablony po stronie Supabase).
- Ochrony tras `/api/*` w middleware (trasy same sprawdzają `locals.user`).
- Zmian w wyglądzie stron (poza ukrytym polem `next` i linkami).
- Resetu hasła (FR-010, poza MVP) i usuwania konta (S-06).
- Rate limitingu logowania (po stronie Supabase).

## Implementation Approach

Faza 1 dodaje funkcję (powrót) na jednym źródle prawdy w `routes.ts`, testowanym jednostkowo. Faza 2 porządkuje trasy auth i przenosi ich błędy na kody (strony auth już mają `authErrorMessage`). Faza 3 robi to samo dla formularzy treningu i biegu. Każda faza zmienia trasy API, więc każda kończy się lokalnym pełnym smoke (procedura z `lessons.md`).

## Critical Implementation Details

- **Otwarte przekierowanie:** `safeNextPath` jest jedyną drogą od wartości z adresu/formularza do `redirect()`. Testy muszą obejmować: `//evil.example`, `/\evil.example`, `https://evil.example`, `javascript:…`, `/workoutsX`, `/auth/signout`, `/workouts/../auth`, pusty, za długi (> 512 znaków), z `#`, poprawne `/workouts`, `/target-race/edit`, `/workouts?x=1`.
- **Kolejność parametrów** przy błędzie logowania z celem: `/auth/signin?error=<kod>&next=<…>`; smoke sprawdza przedrostek `?error=`.
- **Middleware i `?next=`:** kodować przez `encodeURIComponent`; smoke porównuje dokładny `Location`.

## Faza 1: Bezpieczny powrót po logowaniu

### Overview

Wspólna biała lista chronionych tras, `next` w całym przepływie logowania, przekierowanie zalogowanych ze stron auth.

### Changes Required:

#### 1. Trasy i walidacja celu

**File**: `src/lib/routes.ts`, `src/lib/routes.test.ts` (nowy)

**Intent**: Jedno źródło prawdy dla chronionych stron i bezpiecznego powrotu.

**Contract**: `PROTECTED_ROUTES: readonly string[]` (przeniesione z middleware); `isProtectedPath(pathname: string): boolean` (dopasowanie po segmencie); `safeNextPath(raw: string | null | undefined): string | null` — zwraca `pathname + search` tylko dla bezpiecznej ścieżki pod chronionym segmentem, inaczej `null`; `signInPathFor(next: string | null): string` — `/auth/signin` albo `/auth/signin?next=<encoded>`. `DEFAULT_SIGNED_IN_PATH` bez zmian (komentarz zaktualizowany).

#### 2. Middleware

**File**: `src/middleware.ts`

**Intent**: Niezalogowany trafia na logowanie z celem; zalogowany na stronach auth trafia do celu.

**Contract**: chronione (`isProtectedPath`) + brak użytkownika → `redirect(signInPathFor(pathname + search))`. Zalogowany na `/auth/signin` lub `/auth/signup` → `redirect(safeNextPath(url.searchParams.get("next")) ?? DEFAULT_SIGNED_IN_PATH)`.

#### 3. Strony i formularze auth

**File**: `src/pages/auth/signin.astro`, `signup.astro`, `confirm-email.astro`, `src/components/auth/SignInForm.tsx`, `SignUpForm.tsx`

**Intent**: `next` nie ginie w przepływie logowania i rejestracji.

**Contract**: strony czytają `next` przez `safeNextPath`; formularze dostają prop `next?: string` i renderują `<input type="hidden" name="next">`, gdy jest; linki „Załóż konto” / „Zaloguj się” / „Przejdź do logowania” niosą `?next=` (encodeURIComponent).

#### 4. Trasy logowania i rejestracji

**File**: `src/pages/api/auth/signin.ts`, `src/pages/api/auth/signup.ts`

**Intent**: Po zalogowaniu powrót do celu; błędy i rejestracja zachowują cel.

**Contract**: `next = safeNextPath(form.get("next"))`; sukces logowania → `next ?? DEFAULT_SIGNED_IN_PATH`; błąd → dotychczasowe `?error=` + `&next=` gdy jest; sukces rejestracji → `/auth/confirm-email` (+ `?next=`), błąd → `/auth/signup?error=…&next=…`.

#### 5. Smoke

**File**: `scripts/smoke.mjs`

**Contract**: readonly: „protected subpage keeps return path” — `GET /target-race/edit` → `302`, `exactLocation` `/auth/signin?next=%2Ftarget-race%2Fedit`. Full: „signin returns to requested page” — POST z `next=/target-race` → dokładnie `/target-race`; „signin ignores external next” — `next=//evil.example` → dokładnie `/workouts`; „signed-in user skips signin page” — `GET /auth/signin` → dokładnie `/workouts`. Istniejące kroki z przedrostkiem `"/auth/signin"` bez zmian.

### Success Criteria:

#### Automated Verification:

- `npm test` przechodzi; `routes.test.ts` obejmuje przypadki z „Critical Implementation Details”
- Celowe zepsucie `safeNextPath` (np. akceptacja `//`) daje czerwony test (break-check)
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym 4 nowe kroki

#### Manual Verification:

- Wylogowany: `/target-race/edit` → logowanie → po zalogowaniu `/target-race/edit`
- Z `/auth/signin?next=/target-race` przez „Załóż konto” → rejestracja → „Przejdź do logowania” → logowanie → `/target-race`

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 2: Trasy auth zgodne z regułami

### Overview

`prerender = false`, walidacja zod i kody błędów na stronach auth.

### Changes Required:

#### 1. Schemat formularzy auth

**File**: `src/lib/validation/auth.ts` (nowy), `src/lib/validation/auth.test.ts` (nowy)

**Intent**: Twarda reguła „validate input with zod” dla tras auth.

**Contract**: `signInSchema` (`email`: niepusty, format e-mail, ≤ 254; `password`: niepusty, ≤ 72), `signUpSchema` (jak wyżej + `password` ≥ `MIN_PASSWORD_LENGTH` = 6, wspólna stała z `SignUpForm.tsx`); `next` opcjonalny string. Testy: poprawne dane, pusty e-mail, zły format, za krótkie hasło (signup), za długie pola.

#### 2. Trasy auth

**File**: `src/pages/api/auth/signin.ts`, `signup.ts`, `signout.ts`

**Intent**: Zgodność z „Hard rules”; brak dosłownego tekstu w `?error=`.

**Contract**: każda eksportuje `export const prerender = false`; signin/signup: `formData()` w `try` (błąd → `invalid_input`), `safeParse`; niepowodzenie → `?error=invalid_input`; brak Supabase → `?error=unavailable`; błąd Supabase → `?error=<error.code>` jeśli jest na białej liście `auth-errors`, inaczej `?error=unknown`.

#### 3. Mapowanie kodów

**File**: `src/lib/auth-errors.ts`, `src/lib/auth-errors.test.ts` (nowy), `src/pages/auth/signin.astro`, `signup.astro`

**Intent**: Strona pokazuje tylko tekst z białej listy.

**Contract**: `authErrorCode(error: { code?: string } | null): AuthErrorCode` (kod do URL) i `authErrorMessageForCode(code: string | null, action): string | null` (strona: `null` → brak komunikatu, nieznany → komunikat ogólny akcji); nowe kody `invalid_input` („Sprawdź e-mail i hasło.”), `unavailable`, `unknown`. Strony używają `authErrorMessageForCode`. Testy: każdy kod → tekst, nieznany/dowolny tekst → komunikat ogólny.

#### 4. Smoke

**File**: `scripts/smoke.mjs`

**Contract**: „signin rejects wrong password” → `exactLocation` `/auth/signin?error=invalid_credentials`; nowy „signin rejects malformed input” (pusty e-mail) → `/auth/signin?error=invalid_input`; readonly „signin page ignores injected error text” — `GET /auth/signin?error=Twoje%20konto%20zablokowane` → `200`, `bodyExcludes: "Twoje konto zablokowane"`.

### Success Criteria:

#### Automated Verification:

- `grep -L "prerender = false" src/pages/api/auth/*.ts` nic nie zwraca
- `npm test` przechodzi (`auth.test.ts`, `auth-errors.test.ts`)
- Celowe zepsucie mapowania (zwracanie surowego parametru) daje czerwony test (break-check)
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym nowe kroki

#### Manual Verification:

- `/auth/signin?error=Dowolny%20tekst` nie pokazuje tego tekstu; złe hasło pokazuje „Nieprawidłowy e-mail lub hasło.”

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 3: Kody błędów w formularzach

### Overview

`?error=` jako kod na `workouts/new` i `target-race/edit`; reguła w `CLAUDE.md`.

### Changes Required:

#### 1. Komunikaty jako nazwane stałe

**File**: `src/lib/validation/workout.ts`, `src/lib/validation/target-race.ts` (+ istniejące lub nowe `*.test.ts`)

**Intent**: Te same teksty w formularzu (wyspa React) i na stronie po przekierowaniu, adresowane kluczem.

**Contract**: `WORKOUT_ERRORS` / `TARGET_RACE_ERRORS` — obiekty `klucz → polski tekst` (każdy dotychczasowy komunikat + `saveFailed`, `invalidForm`); `fail(ctx, key)` zapisuje tekst jako `message` i klucz w `params.code`; `workoutErrorMessage(code: string | null)` / `targetRaceErrorMessage(code)` → tekst z mapy, nieznany → ogólny „Nie udało się zapisać…”, `null` → `null`. Komunikaty wyświetlane w formularzu bez zmian.

#### 2. Trasy i strony

**File**: `src/pages/api/workouts.ts`, `src/pages/api/target-race.ts`, `src/pages/workouts/new.astro`, `src/pages/target-race/edit.astro`

**Intent**: Zamknąć wektor F1 na formularzach.

**Contract**: trasy przekierowują z `?error=<klucz>` (klucz z `issues[0].params.code`, w razie braku `invalidForm`); strony mapują przez `*ErrorMessage`.

#### 3. Reguła i smoke

**File**: `CLAUDE.md`, `scripts/smoke.mjs`

**Intent**: Następny agent nie wróci do tekstu w `?error=`.

**Contract**: `CLAUDE.md` (`## UI` / Hard rules): „`?error=` niesie kod z białej listy, strona tłumaczy go przez mapę; nigdy tekst z adresu. Powrót po logowaniu tylko przez `safeNextPath` z `src/lib/routes.ts`; nowa chroniona strona → `PROTECTED_ROUTES`.” Smoke: „add workout rejects a future date” → `exactLocation` `/workouts/new?error=dateInFuture`; „set target race rejects a past date” → `/target-race/edit?error=raceDateInPast` (nazwy kluczy wg implementacji).

### Success Criteria:

#### Automated Verification:

- `grep -rn "encodeURIComponent(message)\|encodeURIComponent(result.error" src/pages/api` nic nie zwraca
- `npm test` przechodzi (testy mapowania kodów formularzy)
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi
- `CLAUDE.md` zawiera regułę o kodach `?error=` i `safeNextPath`

#### Manual Verification:

- `/workouts/new?error=Dowolny%20tekst` nie pokazuje tego tekstu; zapis treningu z datą z przyszłości pokazuje „Data nie może być z przyszłości”

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- `routes.test.ts`: biała lista powrotu (przypadki ataku i poprawne).
- `validation/auth.test.ts`, `auth-errors.test.ts`: schematy i mapowanie kodów.
- Testy mapowania kodów formularzy treningu i biegu.

### Integration Tests:

- Lokalny pełny smoke po każdej fazie (procedura z `lessons.md`); po deployu `SMOKE_MODE=readonly` na produkcji (w tym „protected subpage keeps return path” i „signin page ignores injected error text”).

### Manual Testing Steps:

1. Wylogowany → `/target-race/edit` → logowanie → wraca na `/target-race/edit`.
2. Rejestracja z `?next=` → potwierdzenie → logowanie → cel.
3. `/auth/signin?next=//evil.example` → po zalogowaniu `/workouts`.
4. Zalogowany wchodzi na `/auth/signin` → `/workouts`.
5. Strony z `?error=Dowolny%20tekst` nie pokazują tekstu.

## Performance Considerations

Brak istotnych (stała praca na żądanie).

## Migration Notes

Stare linki z `?error=<tekst>` (np. zakładki) pokażą komunikat ogólny zamiast tekstu — zamierzone.

## References

- Roadmap S-05: `context/foundation/roadmap.md` (`### S-05`)
- PRD `## Access Control`: `context/foundation/prd.md:156-162`
- F3 (prerender, zod): `context/archive/2026-11-24-remove-dashboard/follow-ups/review-fixes.md`
- F1 (`?error=` phishing): `context/archive/2026-11-25-ui-auth/follow-ups/review-fixes.md`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Bezpieczny powrót po logowaniu

#### Automated

- [x] 1.1 `npm test` przechodzi; `routes.test.ts` obejmuje przypadki ataku i poprawne — b6d22e6
- [x] 1.2 Celowe zepsucie `safeNextPath` daje czerwony test (break-check) — b6d22e6
- [x] 1.3 `npm run build:gated` przechodzi — b6d22e6
- [x] 1.4 Lokalny pełny smoke przechodzi, w tym 4 nowe kroki — b6d22e6

#### Manual

- [x] 1.5 Wylogowany: `/target-race/edit` → logowanie → powrót na `/target-race/edit` — b6d22e6
- [x] 1.6 `next` przechodzi przez rejestrację i potwierdzenie — b6d22e6

### Phase 2: Trasy auth zgodne z regułami

#### Automated

- [x] 2.1 Wszystkie trasy `/api/auth/*` mają `prerender = false` — 5911b78
- [x] 2.2 `npm test` przechodzi (`auth.test.ts`, `auth-errors.test.ts`) — 5911b78
- [x] 2.3 Celowe zepsucie mapowania daje czerwony test (break-check) — 5911b78
- [x] 2.4 `npm run build:gated` przechodzi — 5911b78
- [x] 2.5 Lokalny pełny smoke przechodzi, w tym nowe kroki — 5911b78

#### Manual

- [x] 2.6 `/auth/signin?error=Dowolny%20tekst` nie pokazuje tekstu; złe hasło pokazuje polski komunikat — 5911b78

### Phase 3: Kody błędów w formularzach

#### Automated

- [x] 3.1 Trasy formularzy nie przekazują tekstu do `?error=` — d6ddd5f
- [x] 3.2 `npm test` przechodzi (mapowanie kodów formularzy) — d6ddd5f
- [x] 3.3 `npm run build:gated` przechodzi — d6ddd5f
- [x] 3.4 Lokalny pełny smoke przechodzi — d6ddd5f
- [x] 3.5 `CLAUDE.md` zawiera regułę o kodach `?error=` i `safeNextPath` — d6ddd5f

#### Manual

- [x] 3.6 `/workouts/new?error=Dowolny%20tekst` nie pokazuje tekstu; data z przyszłości pokazuje polski komunikat — d6ddd5f
