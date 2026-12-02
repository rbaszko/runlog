---
change_id: testing-guards-and-gates
title: Bezpieczniki testów zapisujących i bramki jakości (faza 4 planu testów)
status: archived
created: 2026-12-02
updated: 2026-12-02
archived_at: 2026-12-02T21:46:33Z
---

## Notes

Open a change folder for rollout Phase 4 of context/foundation/test-plan.md: "Bezpieczniki i bramki".
Risks covered: #5 (test zapisujący dane trafia w produkcyjny Supabase — już się zdarzyło przy pełnym smoke), cross-cutting (bramki jakości: nowe testy w build:gated i CI, hooki agenta). Test types planned: guard + hook + CI gates.
Risk response intent:

- #5: uruchomienie testu zapisującego (smoke w pełnym trybie) z adresem produkcji albo z produkcyjnym Supabase kończy się odmową, zanim zostanie wysłane jakiekolwiek żądanie; bezpiecznik bez domyślnej wartości, która go wyłącza.
- cross-cutting: bramki z §5 test-plan.md są faktycznie wpięte (lokalnie, pre-commit, hooki agenta, CI) i opisane zgodnie ze stanem repo.
  After creating the folder, follow the downstream continuation rule.
