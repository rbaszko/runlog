---
change_id: testing-browser-critical-paths
title: Testy e2e krytycznych ścieżek w przeglądarce (faza 3 planu testów)
status: archived
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02T20:04:03Z
---

## Notes

Open a change folder for rollout Phase 3 of context/foundation/test-plan.md: "Krytyczne ścieżki w przeglądarce".
Risks covered: #4 (zmiana formularzy logowania/rejestracji psuje logowanie w przeglądarce, a smoke tego nie wykrywa, bo omija formularz), #1 (ocena pokazuje zły wynik — tu: ścieżka w przeglądarce od dodania treningu do zmiany oceny). Test types planned: e2e (Playwright; /10x-e2e-setup raz, potem /10x-e2e per ryzyko).
Risk response intent:

- #4: biegacz wypełnia formularz w przeglądarce, loguje się i trafia na listę treningów; złe hasło pokazuje komunikat z listy dozwolonych.
- #1: dodanie treningu przez formularz zmienia ocenę widoczną na stronie biegu docelowego (wyrocznia z PRD, nie z kodu).
  After creating the folder, follow the downstream continuation rule.
