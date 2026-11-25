<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Strona startowa RunLog z logo biegowym

- **Plan**: context/changes/ui-home/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-25
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 3 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kontrole automatyczne powtórzone 2026-11-25: 1.1 (Logo, favicon.svg, brak favicon.png), 1.2 (link `/favicon.svg`), 2.2 (brak tekstów startera i `style=`), `npm run lint:ui` (15 czystych plików), `npm run build:gated` (0 błędów, 0 ostrzeżeń). Pełny lokalny smoke (3.3) nie był powtarzany; przeszedł 23/23 z zabezpieczeniami z `lessons.md`, a kod od tamtej pory się nie zmienił. Wiersze Manual mają `[x]` i potwierdzenie człowieka w rozmowie; zrzuty w `screenshots/`.

Zgodność z planem (recenzent 1): wszystkie pozycje kodu w MATCH, łącznie z udokumentowaną zmianą decyzji w Fazie 2; brak naruszeń „What We're NOT Doing”; wartości hex faviconu przeliczone niezależnie zgadzają się z tokenami. Recenzent 2 skompilował `global.css` i potwierdził, że `fill-primary`, `fill-primary/35`, `stroke-link`, `fill-link`, `stroke-foreground`, `fill-foreground` generują CSS; kontrast hasła (`--muted-foreground` na tle) ok. 9:1; `bodyExcludes` jest obsługiwane przez runner smoke (`smoke.mjs:180`).

## Findings

### F1 — Logo z `title` ma nazwę podwójnie (aria-label i title)

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/Logo.astro:23-27
- **Detail**: Z `title` SVG dostaje `role="img"`, `aria-label={title}` i `<title>{title}</title>`. `aria-label` staje się nazwą, a `<title>` może zostać opisem, więc część czytników (NVDA/JAWS w Chrome) przeczyta „RunLog, obraz, RunLog”. Dziś dotyczy tylko `/dev/ui` (Topbar używa logo bez `title`, czyli `aria-hidden`), ale kolejne użycia skopiują wzorzec.
- **Fix**: Usunąć `aria-label`, zostawić `role="img"` + `<title>`.
- **Decision**: FIXED (2026-11-25: `aria-label` usunięte, nazwa z `<title>`)

### F2 — Brief i notatka planu nieaktualne po zmianie decyzji

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/ui-home/plan-brief.md:21,44; context/changes/ui-home/plan.md (notatka w Fazie 2)
- **Detail**: Brief w wierszu „Układ” mówi „na środku logo i nazwa”, a w „Architecture / Approach” że `Logo.astro` używają `Welcome.astro` i `Topbar.astro` — po zmianie decyzji `Welcome` używa `HomeIllustration`, a logo jest tylko w Topbarze. Notatka w Fazie 2 wymienia `fill-background-raised`, którego ilustracja nie używa (są `fill-primary/35`, `fill-link`, `stroke-foreground`).
- **Fix**: Poprawić dwa zdania briefu i listę klas w sekcji „Adaptacje” planu (bloki faz zostają bez zmian).
- **Decision**: FIXED (2026-11-25: brief l. 21 i 44 poprawione; sprostowanie listy klas w „Adaptacjach” planu)

### F3 — Favicon tylko jako SVG, bez PNG i `apple-touch-icon`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/layouts/Layout.astro:18, public/
- **Detail**: Po usunięciu `favicon.png` jest tylko `favicon.svg`. Starsze Safari/iOS nie pokażą ikony, zakładka na ekranie głównym iOS nie ma `apple-touch-icon`, a automatyczne zapytania o `/favicon.ico` dostają 404.
- **Fix**: Wygenerować z `favicon.svg` PNG 32 px i 180 px (zrzut przez headless Chrome) i dodać `<link rel="icon" sizes="32x32">` oraz `apple-touch-icon`; albo odłożyć.
- **Decision**: SKIPPED (2026-11-25: decyzja użytkownika — SVG wystarczy)

### F4 — Topbar bez landmarku `header`/`nav`

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/Topbar.astro:7
- **Detail**: Topbar to `<div>`, więc link „RunLog” i linki logowania są poza landmarkami; czytnik ekranu nie oferuje skoku do nawigacji. Stan sprzed zmiany, ale Topbar zyskał teraz markę.
- **Fix**: Zamienić zewnętrzny `div` na `header`, a grupę linków owinąć w `nav aria-label="Główna"`.
- **Decision**: FIXED (2026-11-25: Topbar to `header`, linki w `nav` „Główna” / „Konto”)

### F5 — Pozostałe strony z gradientowymi nagłówkami

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/pages/auth/_.astro, src/pages/target-race/_.astro
- **Detail**: Strony auth i biegu docelowego mają nadal gradientowe nagłówki i literały; po tej zmianie odróżniają się od strony głównej i list treningów. Poza zakresem tej zmiany (plan: „What We're NOT Doing”).
- **Fix**: Kolejne zmiany `/10x-ui` dla tych widoków.
- **Decision**: DEFERRED (2026-11-25: `follow-ups/review-fixes.md`)
