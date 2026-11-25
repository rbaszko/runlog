<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Powrót na chronioną stronę po logowaniu i spłata długów tras auth (S-05)

- **Plan**: context/changes/protected-pages-return/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-25
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 6 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Uwagi: otwarte przekierowanie zamknięte — każde `redirect()` z danymi użytkownika idzie przez `safeNextPath` (sprawdzone ręcznie m.in. `/%2F%2Fevil.com`, `/workouts/.%2e/api`, `/workouts@evil.com`, CR/LF, spacja na początku, unicode). Brak pętli przekierowań. Wszystkie 4 strony z `?error=` tłumaczą kod przez białą listę (`Object.hasOwn`). Wszystkie 29 tekstów walidacji w formularzach identyczne jak na `main`. ADAPT (ujawnione): `withNext` zamiast `signInPathFor`, `next` czytany poza schematem zod (przez `safeNextPath`), testy kodów w jednym pliku. Kryteria automatyczne powtórzone 2026-11-25: `npm test` 106/106, `prerender = false` we wszystkich trasach API, 0 tekstów w `?error=`, `build:gated` OK. Uwaga wdrożeniowa: readonly krok „protected subpage keeps return path” przejdzie na produkcji dopiero po deployu tej gałęzi.

## Findings

### F1 — Limit długości hasła tylko na serwerze, i liczony w znakach zamiast bajtów

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/validation/auth.ts:12,17,21; src/components/auth/SignInForm.tsx:23-33; SignUpForm.tsx:44-55
- **Detail**: Serwer odrzuca hasło > 72 znaków, formularze tego nie sprawdzają — biegacz widzi ogólne „Sprawdź adres e-mail i hasło.” (przy rejestracji mylące). `.max(72)` liczy jednostki UTF-16, a bcrypt w Supabase ma limit 72 bajtów — długie hasło z polskimi znakami przejdzie zod i skończy się kodem `unknown`.
- **Fix**: Eksportować `MAX_PASSWORD_LENGTH`, sprawdzać długość w bajtach (`TextEncoder`) w schemacie i w obu formularzach z własnym komunikatem („Hasło może mieć najwyżej 72 bajty (ok. 72 znaki bez polskich liter)” lub prościej „Hasło jest za długie”).
- **Decision**: FIXED — MAX_PASSWORD_BYTES = 72 i isPasswordTooLong (TextEncoder) w schemacie i obu formularzach, komunikat „Hasło jest za długie”; testy 72/73 bajty i 36/37 polskich liter

### F2 — Regex e-maila powielony w formularzach, klient nie przycina e-maila

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/auth/SignInForm.tsx:27, SignUpForm.tsx:40
- **Detail**: `EMAIL_PATTERN` jest eksportowany z `validation/auth.ts`, a formularze mają ten sam regex jako literał i testują nieprzycięty e-mail (`" a@b.pl"` odrzucony w przeglądarce, przyjęty przez serwer).
- **Fix**: Importować `EMAIL_PATTERN` i testować `email.trim()` w obu formularzach.
- **Decision**: FIXED — formularze importują EMAIL_PATTERN i testują email.trim()

### F3 — Nieznany kod w formularzu treningu/biegu pokazuje fałszywe „nie udało się zapisać”

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/validation/workout.ts (`workoutErrorMessage`), target-race.ts (`targetRaceErrorMessage`)
- **Detail**: Spreparowany link nie wstawi już własnego tekstu, ale `?error=cokolwiek` pokaże na czystym formularzu „Nie udało się zapisać…”.
- **Fix**: Dla nieznanego kodu zwracać komunikat `invalidForm` („Niepoprawne dane formularza.”) — nieznany kod to i tak niepoprawne żądanie — i dopasować test.
- **Decision**: FIXED — nieznany kod → invalidForm („Niepoprawne dane formularza.”); test zaktualizowany

### F4 — Limit 512 znaków sprawdzany przed normalizacją

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/routes.ts:14,30
- **Detail**: Kodowanie znaków spoza ASCII może wydłużyć wynik ok. 9× (do ~4,6 KB w `Location`). Akceptowalne, ale limit nie jest twardy.
- **Fix**: Sprawdzać też długość wyniku (`pathname + search` ≤ 512), z testem.
- **Decision**: FIXED — limit 512 sprawdzany także na wyniku po normalizacji; test „za długi po zakodowaniu”

### F5 — Brak testów regresji dla sprawdzonych ręcznie wektorów

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/routes.test.ts
- **Detail**: Bezpieczne zachowanie dla `/%2F%2Fevil.com`, `/workouts/.%2e/api`, `/workouts@evil.com`, `/workouts?a=%0d%0a`, spacji na początku zweryfikowane ręcznie, bez testów.
- **Fix**: Dodać te przypadki do `routes.test.ts`.
- **Decision**: FIXED — testy: /%2F%2Fevil.com, /%5Cevil.example, /workouts/.%2e/api, spacja na początku, dane logowania, @ (odrzucane przez białą listę), zakodowane CR/LF i ../ zostają zakodowane

### F6 — Import `MIN_PASSWORD_LENGTH` poza blokiem importów

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/auth/SignUpForm.tsx:10
- **Detail**: Import stoi po pustej linii, w miejscu dawnej stałej.
- **Fix**: Przenieść do bloku importów.
- **Decision**: FIXED — import w bloku importów

### F7 — Drobne różnice tekstów względem planu

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: src/lib/auth-errors.ts (`invalid_input`); src/pages/api/workouts.ts, target-race.ts
- **Detail**: `invalid_input` ma „Sprawdź adres e-mail i hasło.” (plan: „Sprawdź e-mail i hasło.”); stare fallbacki „Niepoprawne dane treningu./biegu.” zastąpione wspólnym „Niepoprawne dane formularza.” (`invalidForm`).
- **Fix**: Zaakceptować obecne brzmienie (pełniejsze, spójne) — zapisane w tym raporcie.
- **Decision**: ACCEPTED — obecne brzmienie: „Sprawdź adres e-mail i hasło.” oraz wspólne „Niepoprawne dane formularza.”
