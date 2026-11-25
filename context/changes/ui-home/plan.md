# Strona startowa RunLog z logo biegowym: plan implementacji

## Overview

Zastępujemy stronę startową startera (`Welcome.astro`: angielski opis, „Sign In/Sign Up”, karty o funkcjach startera, dekoracyjne plamy i gwiazdy) stroną RunLog: na środku logo (profil góry ze ścieżką), nazwa i jedno zdanie po polsku. Logowanie zostaje w prawym górnym rogu, w Topbarze. Logo zastępuje też favicon startera. Wszystko na tokenach z design systemu.

## Current State Analysis

- `src/components/Welcome.astro` (używany tylko w `src/pages/index.astro`):
  - l. 6-15: trzy rozmyte plamy (`bg-purple-500/20`, `bg-blue-500/15`, `bg-indigo-400/10`, `h-[350px]`, `blur-[120px]`) i pole gwiazd w inline `style` z `rgba(...)`;
  - l. 21-42: gradientowy `h1` „RunLog”, angielski opis startera, przyciski „Sign In” / „Sign Up” z literałami;
  - l. 44 i dalej: trzy karty „Authentication Ready”, „Modern Stack”, „Developer Experience”.
  - Razem 40 literałów skanu, 0 tokenów.
- `src/components/Topbar.astro`: dla niezalogowanego po lewej „Niezalogowany” (`text-muted-foreground`), po prawej „Zaloguj się” i „Załóż konto”. Topbar jest na stronie startowej, `/workouts*`, `/target-race*` i `/dev/ui` (strony auth go nie mają), więc wariant dla niezalogowanego widać w praktyce tylko na `/` i `/dev/ui`.
- `src/pages/index.astro`: zalogowany jest przekierowywany na `DEFAULT_SIGNED_IN_PATH` (zmiana `remove-dashboard`), więc stronę startową widzą tylko niezalogowani.
- `src/layouts/Layout.astro:18`: `<link rel="icon" type="image/png" href="/favicon.png" />`, czyli favicon startera 32×32.
- Tokeny: `--primary` (purple-600), `--link` (purple-300), `--foreground`, `--muted-foreground`, publikowane jako `--color-*` (`src/styles/global.css`).
- Kontrola `lint:ui` pilnuje 12 plików (`scripts/check-ui-literals.mjs`), bez `Welcome.astro`.
- Smoke readonly: „home renders” (`/`, `200`) bez sprawdzania treści.

## Desired End State

- `/` dla niezalogowanego: tło `bg-cosmic`, Topbar (po lewej małe logo i „RunLog” jako link do `/`, po prawej „Zaloguj się” i „Załóż konto”), na środku duże logo, nagłówek „RunLog” (`text-foreground`) i zdanie „Sprawdź, czy Twoje treningi wystarczą na wybrany bieg.” (`text-muted-foreground`). Bez tekstów startera, kart, plam i gwiazd.
- `src/components/Logo.astro`: SVG górskiego profilu ze ścieżką, kolory z tokenów, dostępna nazwa „RunLog”, gdy stoi samo.
- Karta przeglądarki pokazuje `favicon.svg` z tym samym logo; `favicon.png` usunięty.
- `Welcome.astro` i `Logo.astro` w `GUARDED_FILES` (0 trafień `lint:ui`).
- Smoke readonly sprawdza, że `/` nie zawiera tekstu startera.

## What We're NOT Doing

- Zmiany dla zalogowanych na `/` (przekierowanie z `remove-dashboard` zostaje).
- Topbar dla zalogowanych (bez logo; tylko wariant dla niezalogowanych).
- Strony logowania i rejestracji (osobne zmiany `/10x-ui`; nie mają Topbara).
- `public/template.png` (nieużywany plik startera; osobne sprzątanie).
- Dekoracyjne tło: plamy i gwiazdy usunięte, bez zamienników.
- Zewnętrzne grafiki i generatory obrazów: logo to ręcznie napisany SVG.

## Implementation Approach

Faza 1 tworzy logo i favicon, żeby ocenić je osobno na `/dev/ui`, zanim trafią na stronę. Faza 2 przebudowuje stronę startową i wariant Topbara dla niezalogowanych. Faza 3 dopisuje nowe pliki do kontroli i smoke.

## Critical Implementation Details

- **Kolory w SVG z tokenów:** w `Logo.astro` klasy Tailwinda `fill-primary`, `stroke-link`, `fill-foreground` (istnieją, bo `@theme inline` publikuje `--color-primary`, `--color-link`, `--color-foreground`), a nie atrybuty `fill="#..."`. `favicon.svg` jest wyjątkiem: przeglądarka nie stosuje do niego CSS strony, więc kolory to stałe wartości hex odpowiadające tokenom `.dark`, zapisane w `context/changes/ui-home/tokens.md`.
- **Dostępność logo:** `Logo.astro` przyjmuje `title?: string`. Z `title` renderuje `role="img"` i `<title>`, bez niego `aria-hidden="true"` (obok napisu „RunLog”).

## Faza 1: Logo i favicon

### Overview

Logo RunLog jako komponent na tokenach i jako favicon.

### Changes Required:

#### 1. Komponent logo

**File**: `src/components/Logo.astro` (nowy)

**Intent**: Jedno źródło logo do użycia na stronie startowej i w Topbarze.

**Contract**: props `size?: number` (piksele, domyślnie 48), `title?: string`, `class?: string`. SVG `viewBox` kwadratowy: zarys dwóch szczytów (`fill-primary`), wijąca się linia trasy (`stroke-link`, zaokrąglone końce) i punkt mety. Brak literałów kolorów i wartości arbitralnych. Dostępność jak w „Critical Implementation Details”.

#### 2. Favicon

**File**: `public/favicon.svg` (nowy), `src/layouts/Layout.astro`, `public/favicon.png` (usunięty)

**Intent**: Karta przeglądarki pokazuje logo RunLog, nie ikonę startera.

**Contract**: `favicon.svg` z tą samą geometrią co `Logo.astro`, kolory hex z tokenów `.dark`, ciemne tło dla kontrastu w jasnych kartach. `Layout.astro:18` → `<link rel="icon" type="image/svg+xml" href="/favicon.svg" />`. `favicon.png` usunięty.

#### 3. Zapis wartości

**File**: `context/changes/ui-home/tokens.md` (nowy)

**Intent**: Stałe kolory faviconu mają źródło w repo.

**Contract**: tabela: element faviconu → hex → token `.dark`, z którego pochodzi.

#### 4. Kitchen sink

**File**: `src/pages/dev/ui.astro`

**Intent**: Logo w kilku rozmiarach do oceny i zrzutu.

**Contract**: sekcja „Logo” z `Logo` w rozmiarach 24, 48 i 96 oraz obok napisu „RunLog”.

### Success Criteria:

#### Automated Verification:

- `Logo.astro` i `public/favicon.svg` istnieją, `public/favicon.png` nie istnieje
- `Layout.astro` linkuje `/favicon.svg`
- Regex `lint:ui` daje 0 trafień w `Logo.astro` i `src/pages/dev/ui.astro`
- `npm run build:gated` przechodzi

#### Manual Verification:

- Logo na `/dev/ui` (24, 48, 96 px) czytelne i kojarzy się z bieganiem w górach
- Favicon w karcie przeglądarki pokazuje nowe logo

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 2: Strona startowa

> **Zmiana decyzji podczas implementacji (2026-11-24, użytkownik, po akceptacji faviconu):** pod nazwą „RunLog” ma być szeroka ilustracja (pasmo gór z trasą i punktem mety, ok. 480×160), a nie logo 96 px nad nazwą. Kolejność na środku: `h1` „RunLog” → ilustracja → zdanie. Ilustracja to nowy komponent `src/components/HomeIllustration.astro` (SVG na tokenach `fill-primary`, `stroke-link`, `fill-foreground`, `fill-background-raised`, dekoracyjny: `aria-hidden`). Duże logo nie trafia na stronę startową; małe zostaje w Topbarze. Faza 3 dopisuje do `GUARDED_FILES` także `HomeIllustration.astro`, więc kryterium 3.1 oznacza 15, nie 14 plików.

### Overview

Nowa strona startowa i wariant Topbara dla niezalogowanych.

### Changes Required:

#### 1. Strona startowa

**File**: `src/components/Welcome.astro`

**Intent**: Strona RunLog zamiast strony startera (C: brakujące tokeny, treść startera).

**Contract**: `bg-cosmic`, `Topbar`, wyśrodkowana sekcja: `Logo` (size 96, `title` niepotrzebny, bo obok jest `h1`), `h1` „RunLog” (`text-foreground`), akapit „Sprawdź, czy Twoje treningi wystarczą na wybrany bieg.” (`text-muted-foreground`). Usunięte: plamy, gwiazdy (inline `style`), opis startera, przyciski „Sign In/Sign Up”, karty funkcji.

#### 2. Topbar dla niezalogowanego

**File**: `src/components/Topbar.astro`

**Intent**: Klasyczny nagłówek: marka po lewej, logowanie po prawej.

**Contract**: w gałęzi bez `user` napis „Niezalogowany” zastąpiony linkiem do `/` z `Logo` (size 24) i tekstem „RunLog” (`text-foreground`, `font-semibold`). Gałąź z `user` bez zmian.

### Success Criteria:

#### Automated Verification:

- Regex `lint:ui` daje 0 trafień w `Welcome.astro`
- `Welcome.astro` nie zawiera „Sign In”, „Sign Up”, „starter” ani `style=`
- `npm run build:gated` przechodzi (Topbar jest w `GUARDED_FILES`)
- Zrzuty `/` desktop (1280 px) i 375 px zapisane w `context/changes/ui-home/screenshots/`

#### Manual Verification:

- `/` (niezalogowany): logo, nazwa i zdanie na środku; „Zaloguj się” i „Załóż konto” w prawym górnym rogu
- Tab przez Topbar: widoczny fokus na „RunLog”, „Zaloguj się”, „Załóż konto”
- Po zalogowaniu Topbar wygląda jak wcześniej

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 3: Utrwalenie

### Overview

Kontrola i smoke obejmują nową stronę.

### Changes Required:

#### 1. Lista pilnowanych plików

**File**: `scripts/check-ui-literals.mjs`

**Intent**: `lint:ui` pilnuje strony startowej i logo.

**Contract**: `GUARDED_FILES` dostaje `src/components/Welcome.astro` i `src/components/Logo.astro` (14 plików).

#### 2. Smoke

**File**: `scripts/smoke.mjs`

**Intent**: Smoke na produkcji wykryje, gdyby wróciła strona startera.

**Contract**: krok readonly „home renders” dostaje `bodyExcludes: "production-ready starter"` (tekst opisu startera).

#### 3. Reguła

**File**: `CLAUDE.md`

**Intent**: Następny agent użyje istniejącego logo.

**Contract**: w sekcji `## UI`: logo to `src/components/Logo.astro` (kolory z tokenów); favicon `public/favicon.svg` ma stałe kolory opisane w `tokens.md` zmiany `ui-home`.

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` kończy się kodem 0 i zgłasza 14 pilnowanych plików
- `npm run build:gated` przechodzi
- Lokalny pełny smoke przechodzi (procedura z `lessons.md`)

#### Manual Verification:

- Wpis w `CLAUDE.md` przejrzany

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`.

---

## Testing Strategy

### Unit Tests:

- Brak runnera testów. Strona statyczna, weryfikacja przez build, `lint:ui`, smoke i zrzuty.

### Integration Tests:

- Lokalny pełny smoke (procedura z `lessons.md`), a po deployu `SMOKE_MODE=readonly` na produkcji.

### Manual Testing Steps:

1. `/dev/ui`: logo w trzech rozmiarach.
2. `/` niezalogowany: układ, polski tekst, logowanie w prawym górnym rogu, desktop i 375 px.
3. Tab przez Topbar: widoczny fokus.
4. Karta przeglądarki: nowy favicon.

## 7 stanów (strona startowa)

- default: zrzuty desktop i 375 px
- hover i focus-visible: linki Topbara (tokeny, bazowy obrys `--ring`)
- disabled, error, empty, loading: N/A (strona statyczna bez danych i kontrolek formularza)

## Performance Considerations

Strona lżejsza niż dziś: usunięte 3 rozmyte warstwy i pole gwiazd. Logo to inline SVG bez dodatkowych żądań.

## Migration Notes

Nie dotyczy. Przeglądarki mogą trzymać stary favicon w cache; po odświeżeniu pojawi się nowy.

## References

- Poprzednie zmiany UI: `context/archive/2026-11-24-ui-workouts-new/`, `context/archive/2026-11-24-ui-workouts-list/`
- Przekierowanie zalogowanych z `/`: `context/archive/2026-11-24-remove-dashboard/`
- Wizja produktu (źródło hasła): `context/foundation/prd.md`, „Vision & Problem Statement”
- Lessons: `context/foundation/lessons.md`

## Adaptacje w trakcie implementacji

1. **Faza 1, `Logo.astro`:** atrybuty dostępności jako jawne `role`, `aria-label`, `aria-hidden` zamiast rozwinięcia obiektu (`astro check` odrzucał typ `role: string`).
2. **Faza 2, ilustracja:** szeroka ilustracja pod nazwą zamiast logo nad nazwą (zob. notatka w Fazie 2); w Fazie 3 `GUARDED_FILES` = 15 plików.
3. **Review (F2):** ilustracja używa klas `fill-primary/35`, `fill-primary`, `stroke-link`, `stroke-foreground`, `fill-link`, `fill-foreground`; `fill-background-raised` z notatki w Fazie 2 nie jest używane.
4. **Review (F1, F4):** `Logo.astro` z `title` ma nazwę tylko z `<title>` (bez `aria-label`); Topbar to `header` z `nav` („Główna” dla zalogowanych, „Konto” dla niezalogowanych).

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Logo i favicon

#### Automated

- [x] 1.1 `Logo.astro` i `public/favicon.svg` istnieją, `public/favicon.png` nie istnieje — cb9e5a6
- [x] 1.2 `Layout.astro` linkuje `/favicon.svg` — cb9e5a6
- [x] 1.3 Regex `lint:ui` daje 0 trafień w `Logo.astro` i `src/pages/dev/ui.astro` — cb9e5a6
- [x] 1.4 `npm run build:gated` przechodzi — cb9e5a6

#### Manual

- [x] 1.5 Logo na `/dev/ui` czytelne i kojarzy się z bieganiem w górach — cb9e5a6
- [x] 1.6 Favicon w karcie przeglądarki pokazuje nowe logo — cb9e5a6

### Phase 2: Strona startowa

#### Automated

- [x] 2.1 Regex `lint:ui` daje 0 trafień w `Welcome.astro` — 7741f9e
- [x] 2.2 `Welcome.astro` nie zawiera tekstów startera ani `style=` — 7741f9e
- [x] 2.3 `npm run build:gated` przechodzi — 7741f9e
- [x] 2.4 Zrzuty `/` desktop i 375 px zapisane — 7741f9e

#### Manual

- [x] 2.5 `/` niezalogowany: logo, nazwa i zdanie na środku; logowanie w prawym górnym rogu — 7741f9e
- [x] 2.6 Tab przez Topbar: widoczny fokus — 7741f9e
- [x] 2.7 Po zalogowaniu Topbar wygląda jak wcześniej — 7741f9e

### Phase 3: Utrwalenie

#### Automated

- [x] 3.1 `npm run lint:ui` kończy się kodem 0 i zgłasza 14 pilnowanych plików — de18b2c
- [x] 3.2 `npm run build:gated` przechodzi — de18b2c
- [x] 3.3 Lokalny pełny smoke przechodzi — de18b2c

#### Manual

- [x] 3.4 Wpis w `CLAUDE.md` przejrzany — de18b2c
