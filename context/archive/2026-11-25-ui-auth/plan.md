# Strony auth na tokenach, wspólny układ z logo i polskie teksty: plan implementacji

## Overview

Strony logowania, rejestracji i potwierdzenia e-maila mają nadal wygląd startera i angielskie teksty, a błędy z Supabase docierają do użytkownika jako surowe komunikaty po angielsku. Wprowadzamy wspólny układ auth z logo (powrót na stronę główną), przepinamy strony na tokeny i komponenty, spolszczamy wszystkie teksty i mapujemy błędy Supabase na polskie komunikaty w trasach API.

## Current State Analysis

- `src/pages/auth/signin.astro`, `signup.astro`, `confirm-email.astro`: ta sama karta (`rounded-2xl border border-white/10 bg-white/10 p-8 text-white backdrop-blur-xl`) skopiowana trzykrotnie, gradientowy `h1` (`from-blue-200 to-purple-200`), linki `text-purple-300`, tekst `text-blue-100/60|80`; po 7 literałów skanu, 0 tokenów. Tytuły kart: „Sign in”, „Sign up”, „Registration successful” / „Check your email”. Brak logo, Topbara i linku do `/`.
- `confirm-email.astro:4-18`: treść zależy od `import.meta.env.DEV` (w dev zakłada automatyczne potwierdzenie); emoji 📧/✅.
- `src/components/auth/SignInForm.tsx`, `SignUpForm.tsx`: oparte na `FormField`, `SubmitButton`, `ServerError` (tokeny, `lint:ui`), ale teksty po angielsku: etykiety („Email”, „Password”, „Confirm password”), placeholdery, walidacja („Email is required”, „Enter a valid email address”, „Password is required”, „Password must be at least 6 characters”, „Please confirm your password”, „Passwords do not match”), `pendingText` („Signing in...”, „Creating account...”), przyciski („Sign in”, „Create account”). `SignUpForm.tsx:67-72`: podpowiedź długości hasła `text-blue-100/50` i angielska odmiana.
- `src/pages/api/auth/signin.ts:12,17`, `signup.ts:11,16`: `?error=` z „Supabase is not configured” albo `error.message` z Supabase.
- `scripts/smoke.mjs`: kroki auth sprawdzają statusy i przedrostki `location` (`/auth/signin?error=`), nie treść komunikatów.
- Wzorce do użycia: `Card`/`CardContent` (`src/components/ui/card.tsx`), `Logo.astro`, link `text-link hover:text-foreground hover:underline`, nagłówek `text-foreground` (jak `/workouts`, `/`).

## Desired End State

- `/auth/signin`, `/auth/signup`, `/auth/confirm-email` korzystają z `src/components/AuthLayout.astro`: `bg-cosmic`, nad kartą link do `/` z `Logo` i „RunLog”, `Card` z nagłówkiem `text-foreground`, treścią i stopką.
- Wszystkie teksty po polsku: tytuły kart, nagłówki, etykiety, placeholdery, walidacja, teksty w trakcie wysyłki, linki, treść potwierdzenia, podpowiedź długości hasła (z polską odmianą).
- Ikony `MailCheck` / `CircleCheck` (lucide) na stronie potwierdzenia, w kolorach z tokenów.
- Błędy Supabase w `?error=` są polskimi komunikatami z `src/lib/auth-errors.ts`; nieznane kody dają komunikat ogólny.
- Skan daje 0 trafień w 6 plikach (3 strony, 2 formularze, `AuthLayout.astro`), które trafiają do `GUARDED_FILES`.

## What We're NOT Doing

- Zmiana logiki `import.meta.env.DEV` na stronie potwierdzenia (tylko teksty i wygląd).
- Powrót na stronę docelową po logowaniu oraz `prerender = false` i walidacja zod w trasach auth (S-05, `follow-ups` z `remove-dashboard`).
- Topbar na stronach auth (decyzja: logo nad kartą).
- Tłumaczenie maili wysyłanych przez Supabase (szablony po stronie Supabase).
- Widoki biegu docelowego (`/target-race*`): osobna zmiana `/10x-ui`.

## Implementation Approach

Faza 1 buduje wspólny układ i przepina na niego trzy strony (wygląd i teksty stron). Faza 2 spolszcza formularze i błędy serwera, z lokalnym pełnym smoke, bo zmienia trasy API. Faza 3 dopisuje pliki do kontroli, dodaje krok smoke i regułę, robi zrzuty.

## Critical Implementation Details

- **Kody błędów Supabase:** `AuthError` z `@supabase/supabase-js` ma pole `code` (np. `invalid_credentials`, `user_already_exists`, `weak_password`, `email_not_confirmed`, `over_email_send_rate_limit`, `email_address_invalid`). Mapowanie po `code`, nie po treści `message`; brak lub nieznany `code` → komunikat ogólny dla danej akcji.
- **Ikony lucide w `.astro`:** komponent React użyty bezpośrednio (`<MailCheck class=... />` z atrybutami), bez przekazywania JSX jako propsów (reguła w `CLAUDE.md`).
- **Lokalny pełny smoke:** wyłącznie według lekcji „Local full smoke” w `lessons.md`; preview na wolnym porcie bez `--force`, nie zatrzymywać serwera dev użytkownika.

## Faza 1: Wspólny układ auth

### Overview

Jeden komponent układu dla trzech stron, z logo i powrotem na stronę główną.

### Changes Required:

#### 1. Układ auth

**File**: `src/components/AuthLayout.astro` (nowy)

**Intent**: Jedna karta auth zamiast trzech kopii, z marką i drogą powrotu na `/` (zarzuty: brakujący wspólny komponent, brak nawigacji).

**Contract**: props `title: string` (tytuł karty przeglądarki i nagłówek `h1`), `centered?: boolean`. Renderuje `Layout` z `title` + „ — RunLog”, `bg-cosmic`, wyśrodkowaną kolumnę: link do `/` z `Logo` (size 32, dekoracyjne) i „RunLog” (`text-foreground font-semibold`), `Card` (`backdrop-blur-xl`) z `h1` (`text-foreground`), domyślnym slotem i slotem `footer` (tekst `text-muted-foreground`).

#### 2. Strony

**File**: `src/pages/auth/signin.astro`, `signup.astro`, `confirm-email.astro`

**Intent**: Strony na wspólnym układzie, po polsku, bez literałów.

**Contract**:

- `signin.astro`: `AuthLayout title="Zaloguj się"`, `SignInForm`, stopka „Nie masz konta? Załóż konto” (link `text-link`).
- `signup.astro`: `AuthLayout title="Załóż konto"`, `SignUpForm`, stopka „Masz już konto? Zaloguj się”.
- `confirm-email.astro`: logika `isAutoConfirmed` bez zmian; treść: dev — „Konto utworzone” / „Możesz się teraz zalogować.” / „Przejdź do logowania” z ikoną `CircleCheck` (`text-success-foreground`); produkcja — „Sprawdź skrzynkę e-mail” / „Wysłaliśmy link potwierdzający na Twój adres e-mail. Kliknij go, aby aktywować konto.” / „Wróć do logowania” z ikoną `MailCheck` (`text-link`). Ikony `aria-hidden`.

### Success Criteria:

#### Automated Verification:

- Skan `lint:ui` daje 0 trafień w `AuthLayout.astro` i trzech stronach auth
- Strony auth nie zawierają angielskich tytułów: `grep -cE 'Sign in|Sign up|Check your email|Registration successful|Don.t have' src/pages/auth/*.astro` = 0
- `npm run build:gated` przechodzi

#### Manual Verification:

- `/auth/signin`, `/auth/signup`, `/auth/confirm-email`: logo nad kartą prowadzi na `/`, karty spójne z `/` i `/workouts`
- Karta przeglądarki pokazuje polski tytuł

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 2: Polskie formularze i błędy

### Overview

Polskie teksty w formularzach i polskie komunikaty błędów z serwera.

### Changes Required:

#### 1. Formularz logowania

**File**: `src/components/auth/SignInForm.tsx`

**Intent**: Wszystkie teksty po polsku.

**Contract**: etykiety „E-mail”, „Hasło”; placeholdery „twoj@email.pl”, „Twoje hasło”; walidacja „Podaj adres e-mail”, „Podaj poprawny adres e-mail”, „Podaj hasło”; przycisk „Zaloguj się”, `pendingText` „Logowanie...”.

#### 2. Formularz rejestracji

**File**: `src/components/auth/SignUpForm.tsx`

**Intent**: Polskie teksty i podpowiedź długości hasła na tokenach z polską odmianą.

**Contract**: etykiety „E-mail”, „Hasło”, „Powtórz hasło”; placeholdery „twoj@email.pl”, „Min. 6 znaków”, „Wpisz hasło ponownie”; walidacja „Podaj adres e-mail”, „Podaj poprawny adres e-mail”, „Podaj hasło”, „Hasło musi mieć co najmniej 6 znaków”, „Powtórz hasło”, „Hasła nie są takie same”; przycisk „Załóż konto”, `pendingText` „Zakładanie konta...”. Podpowiedź `text-muted-foreground`: „Jeszcze N znak/znaki/znaków” (1 → znak; 2–4 poza 12–14 → znaki; reszta → znaków).

#### 3. Mapowanie błędów

**File**: `src/lib/auth-errors.ts` (nowy), `src/pages/api/auth/signin.ts`, `src/pages/api/auth/signup.ts`

**Intent**: Użytkownik widzi polski, zrozumiały komunikat zamiast surowego błędu dostawcy (zarzut: przypadkowa architektura).

**Contract**: `authErrorMessage(error: { code?: string } | null, action: "signin" | "signup"): string`. Mapowanie: `invalid_credentials` → „Nieprawidłowy e-mail lub hasło.”, `email_not_confirmed` → „Potwierdź adres e-mail, klikając link z wiadomości.”, `user_already_exists` → „Konto z tym adresem już istnieje.”, `weak_password` → „Hasło jest za słabe. Użyj co najmniej 6 znaków.”, `over_email_send_rate_limit` → „Za dużo prób. Spróbuj ponownie za kilka minut.”, `email_address_invalid` → „Ten adres e-mail jest nieprawidłowy.”; inne → „Nie udało się zalogować. Spróbuj ponownie.” / „Nie udało się założyć konta. Spróbuj ponownie.”. Brak Supabase („Supabase is not configured”) → „Logowanie jest chwilowo niedostępne.” / „Rejestracja jest chwilowo niedostępna.”. Trasy wstawiają wynik do `?error=`; przekierowania i statusy bez zmian.

### Success Criteria:

#### Automated Verification:

- Formularze nie zawierają angielskich tekstów: `grep -cE 'is required|Enter a valid|do not match|Signing in|Creating account|Your password|Re-enter|more character' src/components/auth/SignInForm.tsx src/components/auth/SignUpForm.tsx` = 0
- `signin.ts` i `signup.ts` nie przekazują `error.message` do `?error=`
- Skan `lint:ui` daje 0 trafień w obu formularzach
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi (procedura z `lessons.md`)

#### Manual Verification:

- Błędne hasło na `/auth/signin` pokazuje „Nieprawidłowy e-mail lub hasło.”
- Walidacja po polsku przy pustym formularzu logowania i rejestracji; podpowiedź „Jeszcze 3 znaki” przy 3-znakowym haśle

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 3: Utrwalenie i stany

### Overview

Kontrola, smoke i reguła obejmują strony auth; zrzuty stanów.

### Changes Required:

#### 1. Lista pilnowanych plików

**File**: `scripts/check-ui-literals.mjs`

**Intent**: `lint:ui` pilnuje stron auth.

**Contract**: `GUARDED_FILES` dostaje `src/components/AuthLayout.astro`, `src/pages/auth/signin.astro`, `src/pages/auth/signup.astro`, `src/pages/auth/confirm-email.astro`, `src/components/auth/SignInForm.tsx`, `src/components/auth/SignUpForm.tsx` (21 plików).

#### 2. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Smoke na produkcji wykryje powrót angielskiej strony logowania.

**Contract**: nowy krok readonly „signin page renders in Polish”: `request("/auth/signin")`, `200`, `bodyIncludes: "Nie masz konta?"`.

#### 3. Reguła

**File**: `CLAUDE.md`

**Intent**: Następny agent pisze teksty po polsku i używa mapowania błędów.

**Contract**: w sekcji `## UI`: teksty interfejsu po polsku (`<html lang="pl">`); strony auth na `AuthLayout.astro`; błędy Supabase tylko przez `authErrorMessage` z `src/lib/auth-errors.ts`, nigdy `error.message` w `?error=`.

#### 4. Zrzuty

**File**: `context/changes/ui-auth/screenshots/` (nowy katalog)

**Intent**: Dowód wizualny 7 stanów dla review.

**Contract**: `signin-desktop.png`, `signin-mobile.png` (375 px), `signin-error.png` (`/auth/signin?error=...` + walidacja pól), `signup-desktop.png`, `confirm-email-desktop.png`. Stany: default, hover/focus-visible (link „RunLog”, pola, przycisk), error (pole i serwer), loading/disabled (pokazane na `/dev/ui`), empty N/A (formularze).

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` kończy się kodem 0 i zgłasza 21 pilnowanych plików
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi, w tym „signin page renders in Polish”
- `CLAUDE.md` ma regułę o polskich tekstach i `authErrorMessage` w sekcji `## UI`
- Zrzuty zapisane w `context/changes/ui-auth/screenshots/`

#### Manual Verification:

- Zrzuty i reguła przejrzane

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- Brak runnera testów. `authErrorMessage` to czysta funkcja; weryfikacja ręczna (błędne hasło) i smoke.

### Integration Tests:

- Lokalny pełny smoke (procedura z `lessons.md`); po deployu `SMOKE_MODE=readonly` na produkcji.

### Manual Testing Steps:

1. `/auth/signin`: logo → `/`, polskie teksty, błędne hasło → polski komunikat.
2. `/auth/signup`: walidacja, podpowiedź hasła, istniejący e-mail → „Konto z tym adresem już istnieje.”.
3. `/auth/confirm-email`: polska treść i ikona.
4. 375 px: karta i logo mieszczą się.

## Performance Considerations

Brak istotnych. Logo i ikony to inline SVG.

## Migration Notes

Nie dotyczy. Linki `?error=` z angielskimi komunikatami (np. z zakładek) nadal się wyświetlą jako tekst.

## References

- Poprzednie zmiany UI: `context/archive/2026-11-24-ui-workouts-new/`, `context/archive/2026-11-24-ui-workouts-list/`, `context/archive/2026-11-24-ui-home/` (`follow-ups/review-fixes.md`, F5)
- Odłożone auth (S-05): `context/archive/2026-11-24-remove-dashboard/follow-ups/review-fixes.md`
- Lessons: `context/foundation/lessons.md`

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Wspólny układ auth

#### Automated

- [x] 1.1 Skan `lint:ui` daje 0 trafień w `AuthLayout.astro` i trzech stronach auth — cc164f0
- [x] 1.2 Strony auth nie zawierają angielskich tytułów — cc164f0
- [x] 1.3 `npm run build:gated` przechodzi — cc164f0

#### Manual

- [x] 1.4 Logo nad kartą prowadzi na `/`, karty spójne z `/` i `/workouts` — cc164f0
- [x] 1.5 Karta przeglądarki pokazuje polski tytuł — cc164f0

### Phase 2: Polskie formularze i błędy

#### Automated

- [x] 2.1 Formularze nie zawierają angielskich tekstów — c3047b6
- [x] 2.2 `signin.ts` i `signup.ts` nie przekazują `error.message` do `?error=` — c3047b6
- [x] 2.3 Skan `lint:ui` daje 0 trafień w obu formularzach — c3047b6
- [x] 2.4 `npm run build:gated` przechodzi — c3047b6
- [x] 2.5 Lokalny pełny smoke przechodzi — c3047b6

#### Manual

- [x] 2.6 Błędne hasło pokazuje „Nieprawidłowy e-mail lub hasło.” — c3047b6
- [x] 2.7 Walidacja po polsku; podpowiedź „Jeszcze 3 znaki” — c3047b6

### Phase 3: Utrwalenie i stany

#### Automated

- [x] 3.1 `npm run lint:ui` kończy się kodem 0 i zgłasza 21 pilnowanych plików — f9e8a69
- [x] 3.2 `npm run build:gated` przechodzi — f9e8a69
- [x] 3.3 Lokalny pełny smoke przechodzi, w tym „signin page renders in Polish” — f9e8a69
- [x] 3.4 `CLAUDE.md` ma regułę o polskich tekstach i `authErrorMessage` — f9e8a69
- [x] 3.5 Zrzuty zapisane w `context/changes/ui-auth/screenshots/` — f9e8a69

#### Manual

- [x] 3.6 Zrzuty i reguła przejrzane
