# Follow-ups z impl-review ui-auth

## F1 — Dowolny tekst z `?error=` w alercie (phishing) — odłożone do S-05

- **Gdzie**: `src/pages/auth/signin.astro:5`, `src/pages/auth/signup.astro:5`, `src/pages/api/auth/signin.ts`, `src/pages/api/auth/signup.ts`; ten sam wzorzec w `/workouts/new` i `/target-race/edit`.
- **Problem**: strony wyświetlają dowolny tekst z `?error=` w `role="alert"`, więc link z tekstem atakującego pokazuje go na naszej domenie (bez XSS — React escapuje).
- **Plan naprawy**: trasy przekierowują z `?error=<kod>`; strona tłumaczy kod przez `authErrorMessage({ code }, action)` (biała lista), nieznany kod → komunikat ogólny. Zrobić razem z S-05 (`protected-pages-return`), które i tak zmienia `signin.ts` (powrót na stronę docelową, `prerender = false`, zod).
- **Decyzja**: Fix B (odłożone), triaż 2026-11-25.
