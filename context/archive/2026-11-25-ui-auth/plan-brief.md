# Strony auth na tokenach, wspólny układ z logo i polskie teksty: plan brief

> Full plan: `context/changes/ui-auth/plan.md`

## What & Why

Logowanie to pierwszy ekran po nowej stronie startowej, a wciąż wygląda jak starter: gradientowy nagłówek, kolory wpisane na sztywno, angielskie teksty i angielskie błędy z Supabase („Invalid login credentials”). Z formularza nie da się też wrócić na stronę główną. Przepinamy trzy strony auth na wspólny układ z logo, na tokenach i w całości po polsku.

## Starting Point

Trzy strony (`signin`, `signup`, `confirm-email`) mają tę samą kartę skopiowaną trzykrotnie (po 7 literałów). Formularze stoją już na wspólnych komponentach z tokenami, ale teksty i walidacja są po angielsku. Trasy API przekazują w `?error=` surowe `error.message` z Supabase.

## Desired End State

Każda strona auth ma nad kartą logo „RunLog” prowadzące na `/`, kartę jak na `/` i `/workouts` oraz wyłącznie polskie teksty, łącznie z walidacją, podpowiedzią długości hasła i komunikatami błędów serwera. Strona potwierdzenia ma ikonę w kolorach motywu zamiast emoji. `lint:ui` i smoke pilnują, żeby to nie wróciło.

## Key Decisions Made

| Decision            | Choice                                                         | Why (1 sentence)                                                                                      | Source |
| ------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- | ------ |
| Zakres              | 3 strony auth jako jeden widok (wspólny układ)                 | Ta sama karta skopiowana trzy razy                                                                    | Plan   |
| Błędy Supabase      | Mapowanie kodów na polskie komunikaty w API (`auth-errors.ts`) | Najczęstszy błąd (złe hasło) był po angielsku; surowe komunikaty dostawcy nie trafiają do użytkownika | Plan   |
| Powrót na `/`       | Logo i „RunLog” nad kartą, bez Topbara                         | Skupiony ekran logowania z marką                                                                      | Plan   |
| Ikona potwierdzenia | `MailCheck` / `CircleCheck` z lucide w kolorach tokenów        | Spójne z ikonami formularzy i motywem                                                                 | Plan   |
| Mapowanie błędów    | Po `error.code`, nieznany kod → komunikat ogólny               | Treść `message` może się zmieniać, kod jest stabilny                                                  | Plan   |

## Scope

**In scope:**

- `AuthLayout.astro`, trzy strony auth, ikony lucide
- Polskie teksty w `SignInForm` / `SignUpForm`, podpowiedź hasła z odmianą
- `src/lib/auth-errors.ts` w `signin.ts` i `signup.ts`
- `GUARDED_FILES` (21), smoke readonly, reguła w `CLAUDE.md`, zrzuty

**Out of scope:**

- Logika `import.meta.env.DEV` na stronie potwierdzenia, Topbar na stronach auth
- S-05 (powrót po logowaniu, `prerender`, zod), maile Supabase, widoki biegu docelowego

## Architecture / Approach

`AuthLayout.astro` (Layout + `bg-cosmic` + logo-link + `Card` z `h1` i slotami) obsługuje trzy strony. Formularze zostają na `FormField`/`SubmitButton`/`ServerError`. Trasy API zamieniają `AuthError.code` na polski tekst przez `authErrorMessage` przed przekierowaniem z `?error=`.

## Phases at a Glance

| Phase                         | What it delivers                                           | Key risk                                                       |
| ----------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------- |
| 1. Wspólny układ auth         | `AuthLayout.astro`, 3 strony bez literałów, polskie tytuły | Rozjechany układ na 375 px                                     |
| 2. Polskie formularze i błędy | Polskie teksty, odmiana w podpowiedzi, `auth-errors.ts`    | Kod błędu Supabase inny niż zakładany (wtedy komunikat ogólny) |
| 3. Utrwalenie i stany         | `lint:ui` 21 plików, smoke po polsku, reguła, zrzuty       | Brak                                                           |

**Prerequisites:** lokalny Supabase do pełnego smoke.
**Estimated effort:** 1 sesja, 3 fazy.

## Open Risks & Assumptions

- Lista kodów błędów Supabase może nie pokrywać wszystkich przypadków; nieznane kody dostają komunikat ogólny.
- Stare linki z `?error=` po angielsku nadal się wyświetlą (tekst z adresu).

## Success Criteria (Summary)

- Nowa osoba loguje się i rejestruje w całości po polsku, także gdy coś pójdzie nie tak.
- Z ekranu logowania jednym kliknięciem wraca na stronę główną.
- Strony auth wyglądają spójnie ze stroną startową i listą treningów.
