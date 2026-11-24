---
change_id: ui-workouts-list
title: Kontrakt design systemu dla listy treningów /workouts
status: archived
created: 2026-11-24
updated: 2026-11-24
archived_at: 2026-11-24T19:36:38Z
---

## Notes

Zmiana prowadzona przez `/10x-ui`.

- **Widok (jeden):** `/workouts`, czyli `src/pages/workouts/index.astro`. Strona korzysta z `Topbar.astro` i `ServerError.tsx`, które są już na tokenach i pod kontrolą `lint:ui`.
- **Źródło tokenów:** `src/styles/global.css` (`.dark`, `@theme inline`); komponenty w `src/components/ui/` (`button`, `input`, `label`, `card`).
- **Wariant kontraktu:** istniejący design system, wprowadzony w zarchiwizowanej zmianie `context/archive/2026-11-24-ui-workouts-new/` (wartości: `tokens.md`, reguły: sekcja `## UI` w `CLAUDE.md`). Rozszerzamy go, bez drugiej palety i bez `shadcn init`.
- **Wstępny audyt (2026-11-24):** `index.astro` ma 20 trafień skanu w 11 liniach (38, 43, 49, 56–58, 69, 76, 83, 87, 91), 0 użyć tokenów i 0 importów z `ui/`.
- **Kandydaci na zarzuty:**
  - Nagłówek nadal z gradientem (`/workouts/new` już bez niego).
  - Odznaka „Liczy się do oceny” w `emerald-*` nie ma odpowiadającej roli w tokenach.
  - Link „Dodaj trening” udaje przycisk.
  - Karty to ręczne `div`/`li` zamiast `Card`.
  - Trening nieliczony do oceny różni się od reszty tylko półprzezroczystością (`opacity-60`).
- **Kontekst z roadmapy:** S-04 `edit-delete-workouts` (proposed) doda akcje edycji i usuwania na pozycji listy. Akcji nie dodajemy w tej zmianie, ale komponent pozycji ma je przyjąć bez przebudowy.
- **Po zmianie:** `src/pages/workouts/index.astro` trafia do `GUARDED_FILES` w `scripts/check-ui-literals.mjs`.
