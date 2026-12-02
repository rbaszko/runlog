---
change_id: testing-readiness-data-to-score
title: Testy oceny gotowości od danych w bazie do wyniku (faza 1 planu testów)
status: archived
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02T14:35:26Z
---

## Notes

Open a change folder for rollout Phase 1 of context/foundation/test-plan.md: "Ocena: od danych do wyniku".
Risks covered: #1 (ocena pokazuje zły wynik przez niewłaściwe dane wejściowe), #2 (lista oznacza inny zestaw treningów niż liczy ocena; stronicowanie gubi lub dubluje), #3 (reguła myli się na granicach z PRD). Test types planned: unit + integration (lokalny Supabase).
Risk response intent:

- #1: dla danych biegacza w bazie strona oceny pokazuje wynik wyliczony ręcznie z tabel PRD; trening sprzed okna, cudzy i "z jutra" nie zmieniają wyniku.
- #2: treningi oznaczone jako liczone to dokładnie te, które wchodzą do oceny; wszystkie strony listy razem = wszystkie treningi, bez duplikatów.
- #3: każda granica z PRD (4 tyg. danych, granica 12 tyg., bieg płaski, tapering, miniona data biegu, progi 49/50 i 79/80) daje wynik i kategorię z ręcznego wyliczenia, nie z kodu.
  After creating the folder, follow the downstream continuation rule.
