---
change_id: testing-access-and-input-bounds
title: Testy izolacji danych biegaczy i walidacji wejścia (faza 2 planu testów)
status: archived
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02T15:28:36Z
---

## Notes

Open a change folder for rollout Phase 2 of context/foundation/test-plan.md: "Granice dostępu i wejścia".
Risks covered: #6 (biegacz czyta, zmienia lub usuwa cudze dane po id, albo nowa tabela biegacza bez RLS lub bez kaskady przy usunięciu konta), #7 (serwer przyjmuje nieprawidłowe dane treningu/biegu fałszujące ocenę, albo ?error=, ?notice=, next przemycają tekst lub zewnętrzny adres). Test types planned: integration (RLS, trasy) + unit.
Risk response intent:

- #6: dla każdej tabeli biegacza inny biegacz dostaje 0 wierszy przy odczycie, zmianie i usunięciu; usunięcie konta czyści wszystkie tabele biegacza.
- #7: trasy odrzucają wartości spoza zakresu kodem z listy dozwolonych; ?error=, ?notice= i next nigdy nie odbijają tekstu ani zewnętrznego adresu.
  After creating the folder, follow the downstream continuation rule.
