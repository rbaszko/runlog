# Ocena gotowości (S-03): plan brief

> Full plan: `context/changes/readiness-score/plan.md` · Research: `context/changes/readiness-score/research.md`

## What & Why

Rdzeń produktu: biegacz po wpisaniu biegu docelowego i treningów widzi punktową ocenę gotowości 0–100 z kategorią i uzasadnieniem (mocne strony, braki). Reguła z PRD musi być powtarzalna i dla przykładu referencyjnego dawać dokładnie 85 — dlatego trafia do czystego modułu z testami. Przy okazji strony biegu przechodzą na tokeny, żeby UI tej części robić raz.

## Starting Point

Treningi (S-01) i bieg docelowy (S-02) działają; `src/lib/dates.ts` ma okno 84 dni i `daysBetween`. Nie ma runnera testów ani modułu oceny. `/target-race` (25 literałów) i `/target-race/edit` (7) mają wygląd startera.

## Desired End State

Na `/target-race` pod kartą biegu: „Gotowość do: <nazwa>”, wynik np. 85/100, kategoria („Gotowy”), lista mocnych stron i braków z wartościami vs próg — albo komunikat (za mało danych, bieg już się odbył, brak biegu). `npm test` (vitest) w `build:gated` pilnuje reguły; obie strony biegu na tokenach i w `lint:ui`.

## Key Decisions Made

| Decision          | Choice                                               | Why (1 sentence)                                      | Source       |
| ----------------- | ---------------------------------------------------- | ----------------------------------------------------- | ------------ |
| Tydzień           | 12 bloków po 7 dni wstecz od dnia oceny              | Zawsze pełne tygodnie, zgodne z oknem 84 dni z S-01   | Plan         |
| Bieg płaski       | D+/km biegu < 5 m/km → pełne 25 pkt                  | Prawie płaskie trasy uliczne nie karzą biegacza       | Plan         |
| Minimum danych    | ≥ 4 z 12 bloków z co najmniej 1 treningiem           | Mierzy ilość danych, nie tylko rozpiętość             | Plan         |
| D+/km treningów   | Suma D+ / suma km w oknie                            | Jak profil biegu; krótkie strome wybiegi nie zawyżają | Plan         |
| Bieg po dacie     | Komunikat zamiast wyniku                             | Ocena do minionego biegu nie ma sensu                 | Plan         |
| Runner testów     | vitest, `npm test` w `build:gated`                   | Natywny dla Vite/Astro; test blokuje deploy           | Plan         |
| Miejsce           | `/target-race`, obie strony na tokeny                | Ocena zależy od biegu; UI robione raz                 | Plan         |
| Oczekiwany poziom | Ciągłe tygodnie (dni/7), 50%→100% między 12 a 2 tyg. | PRD: „rośnie liniowo”                                 | Plan (z PRD) |
| Zaokrąglenie      | Tylko wynik końcowy                                  | PRD: „wynik zaokrąglany”; przykład 85,27 → 85         | Plan (z PRD) |

## Scope

**In scope:**

- `vitest`, `npm test`, testy `dates.ts` i reguły
- `src/lib/readiness.ts` (`computeReadiness`) + helper tygodni w `dates.ts`
- Rola `--warning`, `/target-race` i `/target-race/edit` na tokenach
- `ReadinessCard.astro`, stany w `/dev/ui`, krok smoke, reguła w `CLAUDE.md`, zrzuty

**Out of scope:**

- Zapis i historia ocen, osobna trasa `/readiness`
- S-04 (edycja/usuwanie treningów), S-05 (powrót po logowaniu)
- Zmiany w bazie i API, porady treningowe

## Architecture / Approach

Strona `/target-race` (SSR) ładuje bieg i treningi równolegle, woła czystą funkcję `computeReadiness(workouts, race, today)` i przekazuje wynik (`no-race` / `race-passed` / `insufficient-data` / `score`) do `ReadinessCard.astro`. Moduł nie zna Supabase; testy vitest sprawdzają go na fixture'ach.

## Phases at a Glance

| Phase                         | What it delivers                                  | Key risk                                                 |
| ----------------------------- | ------------------------------------------------- | -------------------------------------------------------- |
| 1. Środowisko testów          | vitest, `npm test` w `build:gated`, testy dat     | Zgodność vitest z wersją Vite w Astro 7                  |
| 2. Reguła oceny               | `readiness.ts` + testy (85, edge case'y)          | Fixture przykładu musi dokładnie odtworzyć wejścia z PRD |
| 3. `/target-race` na tokenach | Rola `--warning`, 2 strony bez literałów          | Zmiana tekstów łamiąca smoke                             |
| 4. Ocena na stronie i stany   | `ReadinessCard`, `/dev/ui`, smoke, reguła, zrzuty | Czytelność uzasadnienia na 375 px                        |

**Prerequisites:** lokalny Supabase do pełnego smoke.
**Estimated effort:** 1–2 sesje, 4 fazy.

## Open Risks & Assumptions

- Próg płaskiego biegu (5 m/km) jest arbitralny; zmiana to jedna stała i test.
- Ocena nie jest w smoke na produkcji (wymaga logowania) — chronią ją testy jednostkowe i pełny smoke lokalnie.

## Success Criteria (Summary)

- Biegacz z danymi przykładu referencyjnego widzi 85 i „Gotowy” z czterema brakami.
- Za mało danych, brak biegu i bieg po dacie dają zrozumiały komunikat zamiast wyniku.
- Reguła jest pokryta testami, które blokują deploy, a strony biegu wyglądają jak reszta aplikacji.
