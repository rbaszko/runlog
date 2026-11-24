<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Kontrakt design systemu dla listy treningów /workouts

- **Plan**: context/changes/ui-workouts-list/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4
- **Date**: 2026-11-24
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kontrole automatyczne powtórzone 2026-11-24: 1.1–1.4 (import `cn`, brak `cn`/`radix-ui` w `package.json`, 2 role w `@theme inline`, 0 hexów), 3.1 w wersji po zmianie decyzji (tekst `sr-only` obecny), `npm run build:gated` (lint, `lint:ui` z 12 czystymi plikami, `astro check` z 0 błędami i 0 ostrzeżeniami, build), 4.3 (`--success` i `buttonVariants` w `## UI`). Wszystkie przeszły. Wszystkie wiersze Manual w Progress mają `[x]` i potwierdzenie człowieka w rozmowie; 3.5 ma zrzuty w `screenshots/`.

Zgodność z planem (recenzent 1): wszystkie pozycje z „Changes Required” są w MATCH, łącznie z udokumentowaną zmianą decyzji w Fazie 3. Brak naruszeń „What We're NOT Doing”. Dodatki w `CLAUDE.md` (ścieżka do nowego `tokens.md`, lista na `/dev/ui`) to aktualizacje wskaźników, nie rozszerzenie zakresu.

## Findings

### F1 — Przygaszona karta obniża kontrast tekstu poniżej WCAG AA

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/workouts/WorkoutListItem.astro:18
- **Detail**: `opacity-60` na całym `<li>` przygasza też tekst, który już jest półprzezroczysty (`--muted-foreground` = blue-100 z 75% krycia na `--card` = biel 10%). Szacunek recenzenta z wartości tokenów: etykiety `dt` (12 px) około 3,3:1, poniżej 4,5:1 z WCAG 1.4.3. Treningi nieliczone to treść, nie wyłączone kontrolki, więc wyjątek dla elementów nieaktywnych nie obowiązuje. Kontrast nie był mierzony narzędziem. Wygląd z przygaszeniem to świadoma decyzja użytkownika po zrzutach (plan, notatka w Fazie 3; research C4 „świadomie bez widocznego statusu”).
- **Fix A ⭐ Recommended**: Przygaszać tylko tło i ramkę karty (np. `bg-card/50 border-border/50` dla nieliczonych) zamiast `opacity-60` na całym `li`, a tekst zostawić w pełnym kontraście.
  - Strength: Zachowuje wizualny sygnał „przygaszone”, który użytkownik wybrał, a tekst wraca do kontrastu reszty listy.
  - Tradeoff: Efekt jest subtelniejszy niż dzisiejsze przygaszenie; wymaga nowego zrzutu i akceptacji wyglądu.
  - Confidence: MED — wartości kontrastu są szacunkiem, nie pomiarem.
  - Blind spot: Nie sprawdzono, czy samo przygaszenie tła jest wystarczająco czytelne jako sygnał.
- **Fix B**: Zostawić jak jest i potraktować jako zaakceptowane ryzyko (już odłożone w research C4).
  - Strength: Zero zmian; zgodne z decyzją użytkownika.
  - Tradeoff: Tekst nieliczonych treningów zostaje poniżej AA.
  - Confidence: HIGH — stan obecny jest znany i udokumentowany.
  - Blind spot: None significant.
- **Decision**: FIXED via Fix A (2026-11-24: nieliczony trening przygasza tylko tło i ramkę `Card` — `border-border/50 bg-card/50` — tekst w pełnym kontraście; wygląd zaakceptowany przez użytkownika, zrzuty podmienione)

### F2 — `cn` w `class:list` niepotrzebne

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/workouts/WorkoutListItem.astro:18
- **Detail**: `class:list={cn(!counted && "opacity-60")}`. `class:list` sam przyjmuje tablice i wartości fałszywe, a jedyne inne użycie w repo (`src/components/Banner.astro:11`) ma formę tablicy. Przy liczonym treningu `cn` daje pusty `class=""`.
- **Fix**: `class:list={[!counted && "opacity-60"]}` i usunięcie importu `cn` (do zrobienia razem z F1, jeśli F1 zmienia tę linię).
- **Decision**: FIXED (2026-11-24: rozwiązane przy F1 — `<li>` bez `class:list`; `cn` używane już tylko do klas `Card`)

### F3 — `class:list` w kodzie, `class=` w regule `CLAUDE.md`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/pages/workouts/index.astro:40, CLAUDE.md (`## UI`, punkt „Astro + React components”)
- **Detail**: Kod ma `<a class:list={buttonVariants()}>`, a nowa reguła w `CLAUDE.md` i plan mówią `<a class={buttonVariants()}>`. Oba działają, bo `buttonVariants()` zwraca string, ale kolejny agent skopiuje regułę, a widok pokazuje co innego.
- **Fix**: W `index.astro` zmienić na `class={buttonVariants()}`, zgodnie z regułą.
- **Decision**: FIXED differently (2026-11-24: `eslint --fix` w tym repo zamienia `class={...}` na `class:list` w `.astro`, więc reguła w `CLAUDE.md` poprawiona na `<a class:list={buttonVariants()}>` z wyjaśnieniem; kod bez zmian)

### F4 — Sekcja listy na `/dev/ui` poza `<main>`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/pages/dev/ui.astro:56-58
- **Detail**: `<section>` z listą stoi po `</main>`, więc poza głównym landmarkiem. Strona dev nie ma też `h1`. Dotyczy tylko strony dev.
- **Fix**: Objąć siatkę formularza i sekcję listy jednym `<main>`.
- **Decision**: FIXED (2026-11-24: jeden `<main>` obejmuje siatkę formularza i sekcję listy na `/dev/ui`)

### F5 — `Badge` ma fokus ze startera shadcn

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/components/ui/badge.tsx:8
- **Detail**: `badge.tsx` ma `focus-visible:ring-[3px] ring-ring/50`, a `button.tsx` i `input.tsx` po review `ui-workouts-new` mają pełny ring `ring-2 ring-ring`. Dziś bez skutków, bo wszystkie odznaki to niefokusowalne `span`; różnica wyjdzie przy `<Badge asChild><a>`.
- **Fix**: Ujednolicić z `button.tsx` (`focus-visible:ring-2 focus-visible:ring-ring`).
- **Decision**: FIXED (2026-11-24: `badge.tsx` ma `outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background`, jak `button.tsx`)
