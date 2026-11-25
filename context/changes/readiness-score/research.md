---
date: 2026-11-25T07:31:57Z
researcher: Claude (Opus 5.5)
git_commit: 11a984b
branch: main
repository: runlog
topic: "Ocena gotowości (S-03): reguła z PRD, dane wejściowe, testy, miejsce w UI"
tags: [research, readiness-score, dates, target-race, ui-contract, testing]
status: complete
last_updated: 2026-11-25
last_updated_by: Claude (Opus 5.5)
---

# Research: Ocena gotowości (S-03)

**Date**: 2026-11-25T07:31:57Z
**Researcher**: Claude (Opus 5.5)
**Git Commit**: 11a984b
**Branch**: main
**Repository**: runlog

## Research Question

Ocena gotowości (S-03): wynik 0–100 z kategorią i uzasadnieniem (mocne strony, braki), komunikat przy < 4 tygodniach danych lub braku biegu docelowego; reguła z PRD z testami jednostkowymi na przykładzie referencyjnym (= 85); widok od razu na tokenach i komponentach (kontrakt UI z CLAUDE.md, nowe pliki do GUARDED_FILES); rozstrzygnąć, czy ocena jest na `/target-race` (wtedy przepiąć tę stronę na tokeny w ramach zmiany), czy w osobnym widoku.

## Summary

- **Reguła jest w pełni opisana w PRD** (`context/foundation/prd.md:127-153`): 4 składowe (30/30/25/15 pkt), oczekiwany poziom 50% → 100% liniowo między 12 a 2 tygodniami do startu, kategorie 0–49 / 50–79 / 80–100, uzasadnienie = składowe ≥ 100% progu (mocne) i < 100% (braki). Przeliczyłem przykład referencyjny: suma składowych przed zaokrągleniem = 85,27 → **85** (tabela PRD sumuje wartości zaokrąglone do 0,1 = 85,2; oba warianty dają 85).
- **Dane wejściowe są gotowe**: `Workout` (`workoutDate` ISO, `distanceKm`, `elevationGainM`) i `TargetRace` (`raceDate`, `distanceKm`, `elevationGainM`) w `src/types.ts:1-27`; jeden bieg na biegacza (`user_id unique`, migracja `20261124145154_create_target_races.sql:51`); `listWorkouts` zwraca wszystkie treningi bez filtra dat (`src/lib/services/workouts.ts:31-44`).
- **Okno i dni są już w `src/lib/dates.ts`**: `SCORING_WINDOW_DAYS = 84`, `scoringWindowStart = today − 83`, `isCountedTowardScore` (okno domknięte [today−83, today]), `daysBetween` na `Date.UTC`, strefa Europe/Warsaw. Plan S-01 zapowiedział, że S-03 użyje tych samych **7-dniowych bloków wstecz od dnia oceny** (`context/archive/2026-11-23-log-workouts/plan-brief.md:22`) — to rozstrzyga pytanie z roadmapy o definicję tygodnia, o ile użytkownik to potwierdzi.
- **Brak runnera testów**: `package.json` nie ma skryptu `test` ani vitest/jest; w `src/` nie ma plików `*.test.*`. Roadmapa i oba poprzednie plany przypisują wybór runnera do S-03. Dodanie zależności (np. vitest) to decyzja użytkownika; test musi trafić do `build:gated` (lekcja „Workers Builds deploys every push to main; `build:gated` is the only gate”).
- **Miejsce w UI — rekomendacja `/target-race`**: ocena zależy od biegu, komunikat „brak biegu docelowego” naturalnie siedzi w pustym stanie tej strony, a plan S-02 przewidział nagłówek „Gotowość do: <nazwa>” (`set-target-race/plan-brief.md:23`). Nowa trasa wymagałaby wpisu w `PROTECTED_ROUTES` (`src/middleware.ts:4`) i linku w Topbarze. Wybór `/target-race` oznacza przepięcie `index.astro` (25 literałów) w tej zmianie; `edit.astro` (7 literałów) można dołączyć tanio albo zostawić.

## Detailed Findings

### Reguła z PRD

- Składowe (`prd.md:134-138`): najdłuższy trening ≥ 50% dystansu biegu (30 pkt); średnia z 4 najmocniejszych tygodni okna ≥ 70% dystansu (30 pkt); D+/km treningów w oknie ≥ 75% D+/km biegu, bieg płaski = 100% (25 pkt); ≥ 75% tygodni okna z co najmniej 3 treningami (15 pkt, próg nieskalowany).
- Oczekiwany poziom (`prd.md:140`): 50% przy ≥ 12 tygodniach do startu, liniowo do 100% przy 2 tygodniach, potem stały. Skaluje progi trzech pierwszych składowych. Przykład: 7 tygodni → 75% (`prd.md:146`).
- Składowa liczona proporcjonalnie, z limitem 100% (`prd.md:132`). Wynik zaokrąglany do pełnych punktów (`prd.md:141`).
- Minimum danych (`prd.md:130`): co najmniej 4 tygodnie z treningami; poniżej — komunikat. Brak biegu (`prd.md:144`) — komunikat zachęcający do wpisania biegu.
- Kryteria akceptacji US-01 (`prd.md:64-75`): wynik 85 i „Gotowy” dla przykładu; powtarzalność; treningi > 12 tygodni nie wpływają; bieg płaski = pełne 25 pkt; aktualizacja po nowym treningu; < 1 s; w przykładzie wszystkie 4 składowe są brakami.
- Przeliczenie przykładu (lokalnie, `node -e`): L = 24,00; V = 25,71; D = 22,22; R = 13,33; suma 85,27 → 85.

### Dane i daty

- Typy: `src/types.ts:1-11` (`Workout`), `:16-27` (`TargetRace`); daty to stringi `YYYY-MM-DD`, bez obiektów `Date`.
- Serwisy: `listWorkouts` (`workouts.ts:31-44`, sortowanie malejąco po dacie, brak filtra okna), `getTargetRace` (`target-race.ts:33-44`, `maybeSingle`). Wzorzec: mapper `toX` z `Number(row.distance_km)` (numeric bywa stringiem, `workouts.ts:24`), błąd → `throw new Error("<fn> failed: …")`, strona łapie i loguje (`src/pages/workouts/index.astro:23-29`).
- `src/lib/dates.ts`: `APP_TIME_ZONE` (:4), `SCORING_WINDOW_DAYS` (:5), `todayInAppZone` (:17), `addDays` (:24), `daysBetween` (:31), `scoringWindowStart` (:40), `isCountedTowardScore` (:45-46). Nagłówek pliku (:1) już wymienia S-03. Brak helpera do dzielenia okna na tygodnie.
- `daysBetween(today, race.raceDate)` jest już użyte do „dni do startu” w `src/pages/target-race/index.astro:30`.

### Testy

- Brak runnera i plików testów w aplikacji (jedyne `*.test.mjs` to narzędzia skilli w `.claude/skills/`).
- Kandydaci na pierwsze testy wskazani wcześniej: `isCountedTowardScore` (granice today, −83, −84), `todayInAppZone` (granica doby UTC/Warszawa, zmiana czasu) — `log-workouts/plan.md:313`; zakresy dat biegu — `set-target-race/plan-brief.md:64`.
- `tech-stack.md:24` opisuje regułę jako „czysty, testowalny moduł TypeScript”; trasa API nie jest potrzebna — obliczenie po stronie SSR strony wystarcza (dane i tak ładuje strona).

### UI i miejsce wyświetlania

- `/target-race/index.astro`: stany pusty (L45-52, tekst „Nie masz jeszcze biegu docelowego.”), karta biegu (L55-91: nazwa, data, „dni do startu”, ostrzeżenie „Data biegu minęła” L68-72, `dl` z dystansem i przewyższeniem, link „Zmień”), gradientowy h1 (L38). 25 literałów palety (ręczne zliczenie wg regexu `check-ui-literals.mjs`), m.in. `from-blue-200`, `bg-white/10`, `bg-purple-600`, `border-amber-400/40`.
- `/target-race/edit.astro`: 7 literałów (karta L54, linki L59/L71, gradient L66). `TargetRaceForm.tsx`: 0.
- Wzorzec do naśladowania: `workouts/index.astro` (`text-foreground`, `buttonVariants()`, Topbar), `WorkoutListItem.astro` (`Card`, `Badge variant="success"`), `WorkoutsEmptyState.astro` (`Card`, `text-link`).
- Komponenty w `src/components/ui/`: badge, button, card, input, label (+ `LibBadge.astro`). Brak Progress/Separator/Alert. Brak tokenu ostrzegawczego (`--warning`/amber) w `src/styles/global.css` — ostrzeżenie „Data biegu minęła” wymaga nowej roli albo użycia istniejącej (`destructive`, `muted`).
- Ograniczenia smoke (`scripts/smoke.mjs`): pusty stan musi zawierać „Nie masz jeszcze biegu docelowego” (L112-114); strona renderuje nazwę biegu (L122) i nie może zawierać starej nazwy po zmianie (L129-131); POST przekierowuje na `/target-race` (L118-136).
- `GUARDED_FILES` (`check-ui-literals.mjs:12-34`, 21 plików) nie obejmuje plików `target-race`.

## Code References

- `context/foundation/prd.md:57-75` — US-01 i kryteria akceptacji
- `context/foundation/prd.md:127-153` — parametry reguły i przykład referencyjny
- `src/types.ts:1-27` — `Workout`, `TargetRace`
- `src/lib/dates.ts:4-46` — strefa, okno 84 dni, `daysBetween`, `isCountedTowardScore`
- `src/lib/services/workouts.ts:31-44` — `listWorkouts` (bez filtra dat)
- `src/lib/services/target-race.ts:33-44` — `getTargetRace`
- `supabase/migrations/20261124145154_create_target_races.sql:51` — jeden bieg na biegacza
- `src/pages/target-race/index.astro:30,38-91` — dni do startu, widok karty, literały
- `src/pages/target-race/edit.astro:54-74` — literały
- `src/middleware.ts:4` — `PROTECTED_ROUTES`
- `scripts/check-ui-literals.mjs:12-34` — `GUARDED_FILES`
- `scripts/smoke.mjs:112-136` — kroki `/target-race`

## Architecture Insights

- Czysta funkcja `computeReadiness(workouts, race, today)` w `src/lib/services/readiness.ts` (albo `src/lib/readiness.ts`) bez dostępu do Supabase — testowalna i deterministyczna; strona `/target-race` ładuje dane (`getTargetRace`, `listWorkouts`) i wywołuje ją w SSR. Zgodne z `tech-stack.md:24` i z regułą „services/helpers w `src/lib/`”.
- Okno i tygodnie powinny korzystać z `dates.ts` (jedno źródło prawdy dla S-01 i S-03), np. nowy helper dzielący okno na 12 bloków po 7 dni wstecz od `today`.
- Wydajność: przy małej skali (PRD: `data_volume: small`) obliczenie w pamięci jest pomijalne; opcjonalnie zawęzić zapytanie do okna (`workout_date >= scoringWindowStart`).

## Historical Context (from prior changes)

- `context/archive/2026-11-23-log-workouts/plan-brief.md:22` — okno 84 dni kroczące; „S-03 użyje tych samych 7-dniowych bloków”.
- `context/archive/2026-11-23-log-workouts/plan.md:40-41,97-99,313` — agregacja tygodniowa i runner testów odłożone do S-03; `dates.ts` jako jedno źródło prawdy; kandydaci na testy.
- `context/archive/2026-11-24-set-target-race/plan.md:168-170` — `daysBetween` dodane z myślą o oczekiwanym poziomie w S-03.
- `context/archive/2026-11-24-set-target-race/plan-brief.md:21,23,26,42,63` — jeden bieg (S-03 nie wybiera biegu); „Gotowość do: <nazwa>”; zachowanie po dacie biegu odłożone do S-03.
- `context/archive/2026-11-24-remove-dashboard/plan-brief.md:19-25` — `/dashboard` usunięty, po zalogowaniu `/workouts`.
- `context/foundation/roadmap.md:113-125,122-123` — blok S-03, dwa otwarte pytania (tydzień, próg płaskiego biegu).

## Related Research

Nie dotyczy — poprzednie zmiany (log-workouts, set-target-race) nie mają `research.md`.

## Open Questions

Decyzje produktowe dla `/10x-plan` (żadna nie blokuje researchu):

1. **Definicja tygodnia** — 7-dniowe bloki wstecz od dnia oceny (zapowiedziane w S-01) czy tygodnie kalendarzowe? Wpływa na regularność i „4 najmocniejsze tygodnie”.
2. **Próg „biegu płaskiego”** — PRD mówi „przewyższenie ≈ 0”; potrzebna liczba (np. 0 m, albo D+/km poniżej progu).
3. **„Co najmniej 4 tygodnie z treningami”** — 4 bloki okna, w których jest ≥ 1 trening, czy rozpiętość od najstarszego treningu w oknie ≥ 28 dni? Dwie interpretacje dają różne wyniki dla 4 treningów w jednym tygodniu sprzed 5 tygodni.
4. **D+/km treningów** — suma przewyższeń / suma dystansów w oknie (agregat) czy średnia z D+/km pojedynczych treningów? Przykład PRD (20 m/km) nie rozróżnia.
5. **Tygodnie do startu** — ciągłe (`dni / 7`, ułamek) czy pełne tygodnie? Przykład (7 tygodni) nie rozróżnia; ciągłe daje płynny wzrost dzień po dniu.
6. **Data biegu minęła** — co pokazać zamiast wyniku (komunikat, wynik „na dzień biegu”, nic)?
7. **Zaokrąglenie** — tylko wynik końcowy (85,27 → 85, zgodnie z PRD „wynik zaokrąglany”) czy składowe do 0,1 jak w tabeli PRD? Rekomendacja: tylko końcowy; oba dają 85 w przykładzie.
8. **Runner testów** — dodać vitest (natywnie z Vite/Astro) i podpiąć `npm test` do `build:gated`? To nowa zależność — decyzja użytkownika.
9. **Miejsce** — `/target-race` (rekomendacja; przepięcie `index.astro` na tokeny w tej zmianie, `edit.astro` opcjonalnie) czy osobna trasa `/readiness`? Oraz rola dla ostrzeżenia „Data biegu minęła” (nowy token `--warning` czy istniejąca rola).
