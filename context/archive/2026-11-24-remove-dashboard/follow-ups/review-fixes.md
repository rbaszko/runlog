# Follow-ups z impl-review (remove-dashboard)

- **F3 — trasy auth bez `prerender = false` i walidacji zod.** `src/pages/api/auth/signin.ts` (oraz `signup.ts`, `signout.ts`) nie spełniają twardych reguł `CLAUDE.md` dla tras API: brak `export const prerender = false` i walidacji wejścia zodem (`form.get(...) as string`). Do zrobienia w S-05 (`protected-pages-return`, który i tak zmienia `signin.ts`) albo w osobnej zmianie porządkującej auth. Źródło: `reviews/impl-review.md`, F3.
