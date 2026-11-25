# Follow-ups z impl-review (ui-home)

- **F5 — pozostałe widoki z gradientowymi nagłówkami i literałami.** `src/pages/auth/{signin,signup,confirm-email}.astro`, `src/pages/target-race/{index,edit}.astro` (oraz `src/components/auth/SignUpForm.tsx`, `src/components/Banner.astro`) nie są jeszcze na tokenach i odróżniają się od strony głównej i list treningów. Kandydaci na kolejne zmiany `/10x-ui`, każda dopisuje swoje pliki do `GUARDED_FILES`. Źródło: `reviews/impl-review.md`, F5.
