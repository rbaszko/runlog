# Kontrakt design systemu dla /workouts/new: plan implementacji

## Overview

Przepinamy widok `/workouts/new` z kolorów wpisanych na sztywno na tokeny i komponenty shadcn, które już leżą w repo. Ten sam ciemny i fioletowy wygląd ma się brać z jednego źródła (`.dark` w `src/styles/global.css`). Naprawiamy stany formularza: ładowanie, błąd i fokus. Dodajemy stronę kitchen sink do zrzutów oraz kontrolę w `build:gated`, która blokuje powrót kolorów wpisanych na sztywno. Zmiana realizuje zarzuty C1–C4 i część C5 z `research.md`.

## Current State Analysis

- Tokeny shadcn są poprawnie zbudowane (`global.css:6-111`, `@theme inline` przez `var()`), ale martwe. W 20 plikach widoków jest 0 użyć klas ról i 181 kolorów wpisanych na sztywno, z czego 40 na ścieżce `/workouts/new` (research, „(a) Od źródła do widoków”).
- `.dark` nigdy nie jest włączane, więc aktywne jest jasne, szare `:root`. `body` ma `bg-background` (biel, `global.css:122`). Ciemny wygląd daje tylko `bg-cosmic` z trzema hexami (`global.css:113-115`).
- `src/components/ui/` zawiera tylko `button.tsx` i `LibBadge.astro`. Pola formularza są ręczne (`auth/FormField.tsx:6-77`), a `SubmitButton` nadpisuje kolory `Button` (`SubmitButton.tsx:18`).
- `SubmitButton` opiera stan ładowania na `useFormStatus` (`SubmitButton.tsx:12`), a wszystkie 4 formularze wysyłają się natywnie na URL: `SignInForm.tsx:43`, `SignUpForm.tsx:66`, `TargetRaceForm.tsx:20`, `WorkoutForm.tsx:17`. Walidacja z `preventDefault` przy błędzie jest w `SignInForm.tsx:36-41`, `SignUpForm.tsx:51-56`, `useTargetRaceForm.ts:36-40` i `useWorkoutForm.ts:38-42`.
- Brak powiązań ARIA błędów (`FormField.tsx:49-72`) i `role="alert"` w `ServerError.tsx:11`. Linki mają tylko bazowe `outline-ring/50` (`global.css:119`).
- `Layout.astro:14` ma `lang="en"`. `Topbar.astro:21,28,31,34` ma angielskie etykiety. `PasswordToggle.tsx` ma angielskie `aria-label` i 2 kolory wpisane na sztywno.
- `AGENTS.md` zawiera jedynie tekst `CLAUDE.md` (wskaźnik), więc jedynym plikiem reguł jest `CLAUDE.md`. Blok `<!-- BEGIN @przeprogramowani/10x-cli -->` zaczyna się po sekcji `## CI`.
- Brak Playwrighta i innego narzędzia do zrzutów ekranu. `build:gated` = `npm run lint && astro check && astro build` (`package.json:8`).

## Desired End State

- `<html lang="pl" class="dark">`. Wszystkie kolory widoku `/workouts/new` pochodzą z tokenów `.dark`, a skan kolorów wpisanych na sztywno daje 0 trafień w plikach z listy kontroli (faza 5).
- `FormField` korzysta z shadcn `Input` i `Label`, karta to `Card`, przycisk to domyślny wariant `Button`, a błąd serwera używa tokenów `destructive`.
- Po kliknięciu „Zapisz trening” z poprawnymi danymi przycisk się blokuje i pokazuje „Zapisywanie...”, a drugie kliknięcie nie wysyła formularza. Tak samo działają 3 pozostałe formularze.
- Czytnik ekranu ogłasza błąd pola (powiązany z polem) i błąd serwera. Fokus z klawiatury jest widoczny na polach, przycisku i linkach.
- `/dev/ui` (tylko `npm run dev`) pokazuje 7 stanów. Zrzuty desktop i 375 px leżą w folderze zmiany.
- `npm run build:gated` uruchamia `lint:ui` i przerywa build, gdy ktoś wpisze kolor na sztywno w pilnowanym pliku. `CLAUDE.md` ma sekcję UI.

### Key Discoveries:

- `button.tsx` ma już fokus na tokenach (`focus-visible:ring-ring/50`) i warianty `dark:`. Działają one dopiero po włączeniu `class="dark"`.
- Wartości `.dark` w `global.css:41-74` mają już `--border` = biel 10%, `--input` = biel 15% i `--destructive` = `oklch(0.704 0.191 22.216)` (red-400). Zmieniamy tylko te tokeny, które odbiegają od obecnego wyglądu.
- Przenosiny komponentów z `auth/` zostały świadomie odłożone w `context/archive/2026-11-23-log-workouts/plan.md:224`. Ta zmiana ich nie przenosi (zob. „What We're NOT Doing”).

## What We're NOT Doing

- Kolory wpisane na sztywno w pozostałych stronach i komponentach (`dashboard.astro`, `workouts/index.astro`, `target-race/*.astro`, `auth/*.astro`, `Welcome.astro`, `Banner.astro`, ok. 140 trafień). **Deferred:** osobne zmiany „jeden widok na zmianę”. Strony te zmienią się wizualnie tylko pośrednio, przez wspólne komponenty i tokeny.
- C5: whitelista albo kody błędów zamiast tekstu w `?error=` oraz powrót na stronę docelową po logowaniu. **Deferred:** dotykają API (`api/workouts.ts`, `api/target-race.ts`, `api/auth/*`) i middleware, więc nie należą do zmiany UI. Zapisane w `research.md` do osobnej zmiany.
- Przełącznik motywu i dopracowanie jasnego `:root`. `:root` zostaje bez zmian, nieużywany.
- Przenoszenie `FormField`/`SubmitButton`/`ServerError` z `auth/` do innego katalogu.
- Zamiana natywnego POST na akcje Reacta albo fetch. Kontrakt API zostaje bez zmian.
- Gradientowy tekst nagłówka. Nagłówek dostaje `text-foreground`.
- Instalacja Playwrighta lub pluginu ESLint.
- Tłumaczenie treści formularzy auth (`SignInForm`/`SignUpForm` po angielsku). Zmieniamy tylko `Topbar` i `aria-label` w `PasswordToggle`, bo są na ścieżce `/workouts/new` albo w `FormField`.

## Implementation Approach

Kolejność zgodna z `/10x-ui`: środowisko i biblioteka → wartości tokenów → jeden widok → stany → utrwalenie. Po każdej fazie wizualnej robimy zrzut desktop i 375 px oraz ponawiamy skan na plikach widoku. Liczba trafień ma spadać: punkt startowy to 40 dopasowań `grep -o` (research), cel po fazie 3 to 0 na liście plików z fazy 5. Wspólne komponenty zmieniamy w miejscu, bez tworzenia kopii, więc formularze auth i biegu docelowego zmieniają się razem z nimi. Każda faza sprawdza je wizualnie.

## Critical Implementation Details

- **Blokada podwójnego wysłania:** `markPending()` wywołujemy w `onSubmit` tylko po udanej walidacji i bez `preventDefault`, więc natywny POST rusza normalnie. Przycisk dostaje `disabled` dopiero przy kolejnym renderze, a wysyłka jest już wtedy w toku. Ponowne `onSubmit` przy `pending === true` musi wywołać `preventDefault`, bo Enter w polu też wysyła formularz. Przy powrocie przyciskiem Wstecz strona może wrócić z bfcache z `pending === true`, więc hook resetuje flagę w `pageshow`, gdy `event.persisted`.
- **`class="dark"` przed wartościami:** faza 1 sama w sobie przyciemnia `body`, a przycisk zostaje fioletowy, bo `SubmitButton` ma jeszcze kolory na sztywno. Faza 1 nie powinna więc zmienić wyglądu `/workouts/new`. Zmianę widać dopiero w fazie 2.

## Faza 1: Środowisko i biblioteka

### Overview

Dodajemy brakujące komponenty shadcn i włączamy ciemny motyw oraz język polski na poziomie dokumentu.

### Changes Required:

#### 1. Komponenty shadcn

**File**: `src/components/ui/input.tsx`, `src/components/ui/label.tsx`, `src/components/ui/card.tsx` (nowe)

**Intent**: Dajemy widokowi komponenty z repo zamiast ręcznych `input`/`label`/`div` (C2).

**Contract**: dodane wyłącznie przez `npx shadcn@latest add input label card`, bez ręcznych zmian w wygenerowanych plikach. Nie uruchamiamy `shadcn init`. `components.json` zostaje bez zmian. Jeśli CLI zechce nadpisać `button.tsx` albo `global.css`, odmawiamy.

#### 2. Dokument

**File**: `src/layouts/Layout.astro`

**Intent**: Włączamy tokeny `.dark` dla całej aplikacji i deklarujemy polski jako język treści (C1, C5).

**Contract**: `<html lang="pl" class="dark">` (l. 14).

### Success Criteria:

#### Automated Verification:

- Nowe pliki istnieją: `ls src/components/ui/{input,label,card}.tsx`
- `git diff --stat` pokazuje zmiany tylko w `Layout.astro`, nowych plikach `ui/` i ewentualnie `package.json`/`package-lock.json` (zależności Radix dla `label`)
- Lint przechodzi: `npm run lint`
- Typy przechodzą: `npx astro check`

#### Manual Verification:

- `/workouts/new` w `npm run dev` wygląda tak jak przed zmianą (gradient, fioletowy przycisk), bez białych pasów przy overscrollu

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 2: Wartości tokenów

### Overview

Przenosimy obecny ciemny i fioletowy wygląd do `.dark`, a `bg-cosmic` przepinamy na tokeny. Surowe wartości zapisujemy w folderze zmiany.

### Changes Required:

#### 1. Wartości `.dark`

**File**: `src/styles/global.css`

**Intent**: Każdy kolor, którego dziś używa `/workouts/new`, ma rolę w `.dark` (C1). Zmieniamy tylko te tokeny, które odbiegają od obecnego wyglądu, a reszta `.dark` zostaje.

**Contract**: w `.dark` ustawiamy tokeny według tabeli. Wartości hex i klas Tailwind konwertujemy na `oklch` (Tailwind 4 definiuje paletę w `oklch`, więc wartości klas bierzemy 1:1 z jej definicji).

| Token                        | Źródło (obecny literał)                                     |
| ---------------------------- | ----------------------------------------------------------- |
| `--background`               | `#0a0e1a` (brzeg `bg-cosmic`)                               |
| `--background-raised` (nowy) | `#0f1529` (środek `bg-cosmic`)                              |
| `--foreground`               | `white` (bez zmian: `oklch(0.985 0 0)`)                     |
| `--card`                     | `white/10` → `oklch(1 0 0 / 10%)`                           |
| `--card-foreground`          | `white`                                                     |
| `--primary`                  | `purple-600`                                                |
| `--primary-foreground`       | `white`                                                     |
| `--ring`                     | `purple-400`                                                |
| `--muted-foreground`         | `blue-100` z ok. 75% krycia (obecnie `blue-100/70` i `/80`) |
| `--link` (nowy)              | `purple-300`                                                |

Nowe tokeny `--background-raised` i `--link` dodajemy też w `:root` (z wartościami pasującymi do jasnego motywu, np. `--background-raised` = `--muted`, `--link` = `--primary`), żeby `:root` i `.dark` miały ten sam zestaw nazw. Publikujemy je w `@theme inline` jako `--color-background-raised` i `--color-link` przez `var()`, bez surowych kolorów w `@theme inline`. `--border`, `--input` i `--destructive` w `.dark` zostają bez zmian.

#### 2. `bg-cosmic` z tokenów

**File**: `src/styles/global.css` (l. 113-115)

**Intent**: Gradient tła strony czyta wartości z tokenów, więc 9 miejsc, które go używają, dostaje kolory z jednego źródła (C1).

**Contract**: `@utility bg-cosmic { background-image: linear-gradient(to bottom, var(--background), var(--background-raised), var(--background)); }`. W `global.css` nie zostaje żaden hex poza blokami `:root`/`.dark`.

#### 3. Fokus bazowy

**File**: `src/styles/global.css` (`@layer base`, l. 117-124)

**Intent**: Linki i przyciski bez własnego stylu fokusu dostają widoczny obrys z tokena (C4).

**Contract**: w `@layer base` reguła `:focus-visible` z `outline: 2px solid var(--ring); outline-offset: 2px` dla `a` i `button`, która zastępuje słabe `outline-ring/50` dla tych elementów. Komponenty z własnym ringiem (`button.tsx`, `input.tsx`) mają `outline-none`, więc nie dostaną podwójnego obrysu.

#### 4. Zapis wartości

**File**: `context/changes/ui-workouts-new/tokens.md` (nowy)

**Intent**: Surowe wartości i ich źródło zostają w repo, więc następna sesja nie musi ich zgadywać.

**Contract**: tabela token → wartość `oklch` → literał źródłowy (z tabeli wyżej). Nad blokiem `.dark` w `global.css` jednolinijkowy komentarz wskazujący ten plik.

### Success Criteria:

#### Automated Verification:

- Brak hexów poza blokami wartości: `grep -nE '#[0-9a-fA-F]{3,8}\b' src/styles/global.css` zwraca 0 linii
- `@theme inline` zawiera `--color-background-raised` i `--color-link`: `grep -cE -- '--color-(background-raised|link):' src/styles/global.css` = 2
- `npm run lint` i `npx astro check` przechodzą
- `npm run build` przechodzi

#### Manual Verification:

- Gradient tła na `/workouts/new`, `/workouts`, `/auth/signin` i `/` wygląda tak jak przed zmianą (porównanie zrzutów przed i po)
- Tab przez linki Topbara i „Anuluj” pokazuje wyraźny fioletowy obrys

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 3: Jeden widok

### Overview

Przepinamy pliki ścieżki `/workouts/new` na tokeny i komponenty z `ui/`, aż skan da 0 trafień.

### Changes Required:

#### 1. Pole formularza

**File**: `src/components/auth/FormField.tsx`

**Intent**: Pole korzysta z shadcn `Label` i `Input`, a ikona i `endContent` zostają (C2).

**Contract**: props `FormFieldProps` bez zmian (4 formularze nie wymagają zmian w wywołaniach). `Input` dostaje `className` z `pl-10` dla ikony. Ikona `text-muted-foreground`, etykieta `text-muted-foreground`. Stan błędu przez `aria-invalid` (styl `aria-invalid:border-destructive` jest już w `input.tsx`), komunikat `text-destructive`. Usuwamy stałą `inputBase` i wszystkie klasy palety.

#### 2. Przełącznik hasła

**File**: `src/components/auth/PasswordToggle.tsx`

**Intent**: Usuwamy kolory wpisane na sztywno i tłumaczymy `aria-label`, bo element siedzi w `FormField`.

**Contract**: `text-muted-foreground hover:text-foreground`, `aria-label` „Pokaż hasło” / „Ukryj hasło”.

#### 3. Przycisk wysyłania

**File**: `src/components/auth/SubmitButton.tsx`

**Intent**: Przycisk korzysta z domyślnego wariantu `Button` (`bg-primary`), bez nadpisywania kolorów (C1, C2).

**Contract**: `className` ogranicza się do układu (`w-full`). Spinner `border-primary-foreground/30 border-t-primary-foreground`. Stan ładowania zmienia się w fazie 4.

#### 4. Błąd serwera

**File**: `src/components/auth/ServerError.tsx`

**Intent**: Blok błędu używa tokenów `destructive` (C1).

**Contract**: `border-destructive/30 bg-destructive/10 text-destructive`. `role="alert"` dochodzi w fazie 4.

#### 5. Widok

**File**: `src/pages/workouts/new.astro`

**Intent**: Karta to `Card`, nagłówek i link korzystają z tokenów (C1, C2).

**Contract**: `Card` + `CardContent` (opcjonalnie `CardHeader`/`CardTitle` dla „Dodaj trening”) z `backdrop-blur-xl` jako jedyną dodatkową klasą wyglądu. Nagłówek `text-foreground`, bez gradientu. Link „Anuluj” `text-link hover:text-foreground hover:underline`.

#### 6. Topbar

**File**: `src/components/Topbar.astro`

**Intent**: Nawigacja z tokenów i po polsku (C1, C5).

**Contract**: kontener `border-border bg-card/50 text-muted-foreground`, e-mail `text-muted-foreground`, linki i przycisk wylogowania `text-link hover:text-foreground`. Etykiety: „Wyloguj”, „Niezalogowany”, „Zaloguj się”, „Załóż konto”.

### Success Criteria:

#### Automated Verification:

- Skan z `/10x-ui` daje 0 trafień w: `src/pages/workouts/new.astro`, `src/components/workouts/WorkoutForm.tsx`, `src/components/auth/{FormField,PasswordToggle,SubmitButton,ServerError}.tsx`, `src/components/Topbar.astro`
- `npm run lint` i `npx astro check` przechodzą
- `npm run build` przechodzi

#### Manual Verification:

- Zrzuty `/workouts/new` desktop (1280 px) i 375 px: wygląd zbliżony do obecnego, bez brakujących ikon i z czytelnymi etykietami
- `/auth/signin`, `/auth/signup` i `/target-race/edit` (widoki dotknięte pośrednio): pola, przycisk, przełącznik hasła i błąd wyglądają spójnie i są czytelne
- Topbar po polsku na stronach zalogowanych i niezalogowanych

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 4: Stany

### Overview

Domykamy macierz 7 stanów: działający stan ładowania w 4 formularzach, błędy dostępne dla czytników ekranu i strona kitchen sink ze zrzutami.

### Changes Required:

#### 1. Hook stanu wysyłania

**File**: `src/components/hooks/useSubmitPending.ts` (nowy)

**Intent**: Jedno źródło flagi „formularz w trakcie wysyłania” przy natywnym POST, zamiast `useFormStatus`, który tu nie działa (C3).

**Contract**: `useSubmitPending(): { pending: boolean; markPending: () => void }`. Nasłuchuje `pageshow` i resetuje `pending` do `false`, gdy `event.persisted` (zob. Critical Implementation Details).

#### 2. Formularze

**File**: `src/components/hooks/useWorkoutForm.ts`, `src/components/hooks/useTargetRaceForm.ts`, `src/components/auth/SignInForm.tsx`, `src/components/auth/SignUpForm.tsx`, `src/components/workouts/WorkoutForm.tsx`, `src/components/target-race/TargetRaceForm.tsx`

**Intent**: Każdy z 4 formularzy po udanej walidacji oznacza wysyłkę, a przy trwającej wysyłce blokuje ponowne `submit`.

**Contract**: `handleSubmit`: gdy `pending`, wywołuje `preventDefault()`. Gdy walidacja nie przechodzi, `preventDefault()` jak dziś. W pozostałych przypadkach `markPending()`. Hooki `useWorkoutForm`/`useTargetRaceForm` zwracają dodatkowo `pending`. Formularze przekazują `pending` do `SubmitButton`.

#### 3. Przycisk wysyłania

**File**: `src/components/auth/SubmitButton.tsx`

**Intent**: Stan ładowania pochodzi z propsa, nie z `useFormStatus`.

**Contract**: nowy wymagany prop `pending: boolean` (`disabled={pending}`), import `useFormStatus` usunięty.

#### 4. Błędy dostępne dla czytników ekranu

**File**: `src/components/auth/FormField.tsx`, `src/components/auth/ServerError.tsx`

**Intent**: Czytnik ekranu wiąże błąd z polem i ogłasza błąd serwera (C4).

**Contract**: komunikat błędu ma `id={`${id}-error`}`. `Input` dostaje `aria-invalid={!!error}` i `aria-describedby` wskazujące ten `id` tylko przy błędzie. `ServerError` ma `role="alert"`.

#### 5. Kitchen sink

**File**: `src/pages/dev/ui.astro` (nowy)

**Intent**: Jedna strona ze wszystkimi stanami widoku do zrzutów i review. Na produkcji niedostępna.

**Contract**: na początku frontmattera `if (!import.meta.env.DEV) return new Response(null, { status: 404 });`. Używa `Layout` i `bg-cosmic`. Sekcje: default (`WorkoutForm` z `client:load`), hover i focus-visible (instrukcja w podpisie: najechanie i Tab, uchwycone na zrzucie), disabled (`SubmitButton pending`), error pola (`FormField` z `error`), error serwera (`ServerError`), loading (`SubmitButton pending`), empty (podpis „N/A: formularz ma placeholdery i domyślną datę”). Na stronie tylko tokeny, bez kolorów wpisanych na sztywno.

#### 6. Zrzuty

**File**: `context/changes/ui-workouts-new/screenshots/` (nowy katalog)

**Intent**: Dowód wizualny bramki dla review.

**Contract**: `dev-ui-desktop.png` (1280 px) i `dev-ui-mobile.png` (375 px), plus `dev-ui-focus.png` z fokusem na polu i na linku.

### Success Criteria:

#### Automated Verification:

- `useFormStatus` nie występuje w `src/`: `grep -rn useFormStatus src` zwraca 0 linii
- Skan z `/10x-ui` daje 0 trafień w plikach z fazy 3 oraz w `src/pages/dev/ui.astro`
- `npm run lint` i `npx astro check` przechodzą
- `npm run build` przechodzi, a `/dev/ui` w buildzie produkcyjnym (`npm run preview`) zwraca 404
- Lokalny pełny smoke przechodzi (lokalny Supabase, nigdy produkcja): `npm run smoke`

#### Manual Verification:

- DevTools → throttling „Slow 3G” → „Zapisz trening”: przycisk pokazuje „Zapisywanie...” i jest zablokowany, a ponowne kliknięcie lub Enter nie tworzy drugiego treningu
- Po zapisie → Wstecz: przycisk na `/workouts/new` jest znowu aktywny
- To samo dla logowania, rejestracji i biegu docelowego (przycisk blokuje się po poprawnym submit)
- Czytnik ekranu (NVDA lub Narrator) przy błędnym dystansie czyta etykietę pola i komunikat błędu. Błąd serwera (`/workouts/new?error=test`) jest ogłaszany
- Zrzuty z `/dev/ui` zapisane i obejrzane: każdy z 7 stanów widoczny albo opisany jako N/A

**Implementation Note**: Po zielonych kontrolach automatycznych zatrzymaj się na ręczne potwierdzenie przed kolejną fazą.

---

## Faza 5: Utrwalenie

### Overview

Kontrola automatyczna i reguła dla agentów, żeby następna zmiana nie wpisała kolorów na sztywno.

### Changes Required:

#### 1. Skrypt kontroli

**File**: `scripts/check-ui-literals.mjs` (nowy)

**Intent**: Skan z `/10x-ui` jako kontrola blokująca dla plików, które ta zmiana wyczyściła.

**Contract**: bez zależności (tylko `node:fs`). Lista pilnowanych plików w stałej na górze skryptu: pliki z fazy 3 i `src/pages/dev/ui.astro`. Regex z `/10x-ui` rozszerzony o `placeholder-`. Gdy dostaje ścieżki w argumentach (z lint-staged), sprawdza tylko ich część wspólną z listą, a bez argumentów sprawdza całą listę. Każde trafienie wypisuje jako `plik:linia: dopasowanie`. Kod wyjścia 1 przy trafieniach, 0 bez nich.

#### 2. Skrypty npm i lint-staged

**File**: `package.json`

**Intent**: Kontrola blokuje deploy (zgodnie z `lessons.md`: jedyną bramką jest `build:gated`) i commit.

**Contract**: `"lint:ui": "node scripts/check-ui-literals.mjs"`. `build:gated` = `npm run lint && npm run lint:ui && astro check && astro build`. W `lint-staged` dla `*.{ts,tsx,astro}` dodajemy `node scripts/check-ui-literals.mjs` obok `eslint --fix`.

#### 3. Reguła UI

**File**: `CLAUDE.md`

**Intent**: Następny agent wie, gdzie są tokeny i komponenty i czego nie robić. Wpisujemy to poza blokiem, który 10x-cli nadpisuje.

**Contract**: nowa sekcja `## UI` po `## CI`, a przed `<!-- BEGIN @przeprogramowani/10x-cli -->`. Zawiera:

- tokeny: `src/styles/global.css`; aplikacja działa w `.dark`; nowe kolory dodajemy jako role w `:root` i `.dark` i publikujemy przez `@theme inline`;
- komponenty: przed stworzeniem komponentu sprawdź `src/components/ui/`, a brakujące dodawaj przez `npx shadcn@latest add`;
- zakaz kolorów palety, hex/rgb/oklch i wartości arbitralnych w widokach; pilnuje tego `npm run lint:ui`; lista plików rośnie z kolejnymi zmianami UI;
- kitchen sink: `/dev/ui`, tylko w dev;
- formularze z natywnym POST: stan ładowania przez `useSubmitPending`, nie `useFormStatus`.

`AGENTS.md` wskazuje na `CLAUDE.md`, więc nie wymaga zmian.

### Success Criteria:

#### Automated Verification:

- `npm run lint:ui` kończy się kodem 0
- Kontrola działa: tymczasowe dopisanie `text-red-500` w `src/components/auth/ServerError.tsx` daje kod 1 i wypisuje `plik:linia`, a po cofnięciu kod 0
- `npm run build:gated` przechodzi
- `CLAUDE.md` ma sekcję `## UI` przed znacznikiem `BEGIN @przeprogramowani/10x-cli`: `grep -n "^## UI\|BEGIN @przeprogramowani" CLAUDE.md` pokazuje `## UI` z niższym numerem linii

#### Manual Verification:

- Commit pliku z kolorem wpisanym na sztywno w pilnowanym pliku zostaje zablokowany przez pre-commit
- Pozycje odłożone (pozostałe strony, część C5) są w `research.md` pod `## Charges` oznaczone jako **deferred** z uzasadnieniem

**Implementation Note**: Po zielonych kontrolach automatycznych przejdź do `/10x-impl-review`. Według `/10x-ui` uwagi o UI nie są domyślnie kosmetyczne.

---

## Testing Strategy

### Unit Tests:

- Brak runnera testów w repo. Ta zmiana go nie wprowadza. Logika `useSubmitPending` jest weryfikowana ręcznie (throttling, bfcache).

### Integration Tests:

- `npm run smoke` lokalnie (flow auth przez zmienione `SignInForm`/`SignUpForm`/`SubmitButton`). Przeciw produkcji tylko `SMOKE_MODE=readonly` (lessons.md).

### Manual Testing Steps:

1. `/dev/ui` na desktopie i 375 px: 7 stanów, zrzuty do `screenshots/`.
2. `/workouts/new` z throttlingiem: blokada przycisku, brak duplikatu treningu.
3. Tab przez Topbar, pola, przycisk i „Anuluj”: widoczny fokus na każdym elemencie.
4. Czytnik ekranu: błąd pola i błąd serwera.
5. Widoki dotknięte pośrednio: `/auth/signin`, `/auth/signup`, `/target-race/edit`, `/workouts`, `/dashboard`.

## Performance Considerations

Brak istotnych. Dochodzą 3 małe komponenty shadcn (`label` dokłada `@radix-ui/react-label`) i listener `pageshow` na każdy formularz.

## Migration Notes

Nie dotyczy (brak zmian danych i API). Rollback to revert commitów fazy. Tokeny w `:root` zostają nietknięte poza dwoma nowymi nazwami.

## References

- Research: `context/changes/ui-workouts-new/research.md` (zarzuty C1–C5)
- Skill: `.claude/skills/10x-ui/SKILL.md`, checklista `.claude/skills/10x-ui/references/ui-quality-checklist.md`
- Poprzednie decyzje: `context/archive/2026-11-23-log-workouts/plan.md:224`
- Lessons: `context/foundation/lessons.md` (`build:gated`, smoke tylko readonly na produkcji)

## Adaptacje w trakcie implementacji

Odstępstwa od sekcji „Changes Required” powyżej (bloki faz zostają bez zmian jako zapis pierwotnego planu):

1. **Faza 1, komponenty shadcn:** `npx shadcn@latest add` wygenerował import `cn` z paczki npm `cn` (i ją doinstalował) oraz zbiorczą paczkę `radix-ui`. Importy przepięto na `@/lib/utils`, paczkę `cn` odinstalowano, a `radix-ui` zastąpiono `@radix-ui/react-label` (jak `@radix-ui/react-slot` w `button.tsx`). Commit 62e3135.
2. **Faza 4, kitchen sink:** ikony podane jako JSX w propsach z pliku `.astro` nie są elementami Reacta (`/dev/ui` zwracało 500, czego `astro check` i build nie wykryły). Stany 2–6 przeniesiono do `src/components/dev/KitchenSink.tsx`; `ui.astro` renderuje go obok `WorkoutForm`. Stany disabled i loading są w jednej karcie, bo oba wynikają z `pending`. Commit 87608e7.
3. **Faza 4, zrzuty:** zamiast jednego `dev-ui-focus.png` są dwa (`dev-ui-focus-field.png`, `dev-ui-focus-link.png`), bo fokus może być naraz tylko na jednym elemencie. Commit 87608e7.
4. **Faza 5, skrypt:** `scripts/check-ui-literals.mjs` używa `node:path` obok `node:fs` (normalizacja ścieżek z lint-staged); nadal bez zależności zewnętrznych. Lista `GUARDED_FILES` obejmuje też `KitchenSink.tsx`. Commit 9612744.
5. **Review (F1):** `useSubmitPending` ma awaryjny reset `pending` po 15 s, bo przerwana wysyłka (Esc, Stop) zostawiała przycisk zablokowany. Raport: `reviews/impl-review.md`.
6. **Review (F2):** regex skryptu łapie też klasy z segmentem strony/modyfikatora (`border-t-white`, `ring-offset-white`), `decoration`/`accent`/`caret`, dowolne wartości arbitralne i funkcje `color-mix`/`lab`; nie zgłasza kotwic `href="#..."`. Raport: `reviews/impl-review.md`.
7. **Review (F5):** po nieudanej walidacji klienta fokus przechodzi na pierwsze pole z `aria-invalid` (`focusFirstInvalidField` w `src/lib/form.ts`, użyte w 4 formularzach).
8. **Review (F6):** podpowiedź pola (`hint`) ma `id="<pole>-hint"` i jest wskazywana w `aria-describedby`, gdy nie ma błędu.
9. **Review (F8):** `Button` i `Input` mają pełny ring `--ring` (`ring-2`, w przycisku z `ring-offset-2`) zamiast `ring-ring/50 ring-[3px]`; zrzut `dev-ui-focus-button.png`.
10. **Review (F10):** `scripts/check-ui-literals.mjs` liczy ścieżki od katalogu repo i zgłasza brakujący pilnowany plik czytelnym komunikatem.

## Progress

> Convention: `- [ ]` pending, `- [x]` done. Append ` — <commit sha>` when a step lands. Do not rename step titles. See `references/progress-format.md`.

### Phase 1: Środowisko i biblioteka

#### Automated

- [x] 1.1 Nowe pliki istnieją: `ls src/components/ui/{input,label,card}.tsx` — 62e3135
- [x] 1.2 `git diff --stat` pokazuje zmiany tylko w `Layout.astro`, nowych plikach `ui/` i ewentualnie `package.json`/`package-lock.json` — 62e3135
- [x] 1.3 Lint przechodzi: `npm run lint` — 62e3135
- [x] 1.4 Typy przechodzą: `npx astro check` — 62e3135

#### Manual

- [x] 1.5 `/workouts/new` w `npm run dev` wygląda tak jak przed zmianą, bez białych pasów przy overscrollu — 62e3135

### Phase 2: Wartości tokenów

#### Automated

- [x] 2.1 Brak hexów poza blokami wartości w `global.css` — 0cc9eac
- [x] 2.2 `@theme inline` zawiera `--color-background-raised` i `--color-link` — 0cc9eac
- [x] 2.3 `npm run lint` i `npx astro check` przechodzą — 0cc9eac
- [x] 2.4 `npm run build` przechodzi — 0cc9eac

#### Manual

- [x] 2.5 Gradient tła na `/workouts/new`, `/workouts`, `/auth/signin` i `/` wygląda tak jak przed zmianą — 0cc9eac
- [x] 2.6 Tab przez linki Topbara i „Anuluj” pokazuje wyraźny fioletowy obrys — 0cc9eac

### Phase 3: Jeden widok

#### Automated

- [x] 3.1 Skan z `/10x-ui` daje 0 trafień w plikach ścieżki `/workouts/new` — 247c15d
- [x] 3.2 `npm run lint` i `npx astro check` przechodzą — 247c15d
- [x] 3.3 `npm run build` przechodzi — 247c15d

#### Manual

- [x] 3.4 Zrzuty `/workouts/new` desktop i 375 px: wygląd zbliżony do obecnego, czytelne etykiety — 247c15d
- [x] 3.5 Widoki dotknięte pośrednio wyglądają spójnie i są czytelne — 247c15d
- [x] 3.6 Topbar po polsku na stronach zalogowanych i niezalogowanych — 247c15d

### Phase 4: Stany

#### Automated

- [x] 4.1 `useFormStatus` nie występuje w `src/` — 87608e7
- [x] 4.2 Skan daje 0 trafień w plikach z fazy 3 oraz w `src/pages/dev/ui.astro` — 87608e7
- [x] 4.3 `npm run lint` i `npx astro check` przechodzą — 87608e7
- [x] 4.4 `npm run build` przechodzi, a `/dev/ui` w preview zwraca 404 — 87608e7
- [x] 4.5 Lokalny pełny smoke przechodzi: `npm run smoke` — 87608e7

#### Manual

- [x] 4.6 Throttling: przycisk „Zapisywanie...” zablokowany, brak duplikatu treningu — 87608e7
- [x] 4.7 Po zapisie → Wstecz: przycisk znowu aktywny — 87608e7
- [x] 4.8 Logowanie, rejestracja i bieg docelowy blokują przycisk po poprawnym submit — 87608e7
- [x] 4.9 Czytnik ekranu czyta błąd pola i ogłasza błąd serwera — 87608e7
- [x] 4.10 Zrzuty z `/dev/ui` zapisane: 7 stanów widocznych albo N/A — 87608e7

### Phase 5: Utrwalenie

#### Automated

- [x] 5.1 `npm run lint:ui` kończy się kodem 0 — 9612744
- [x] 5.2 Kontrola wykrywa tymczasowy literał i wypisuje `plik:linia` — 9612744
- [x] 5.3 `npm run build:gated` przechodzi — 9612744
- [x] 5.4 `CLAUDE.md` ma sekcję `## UI` przed blokiem 10x-cli — 9612744

#### Manual

- [x] 5.5 Pre-commit blokuje commit z kolorem wpisanym na sztywno w pilnowanym pliku — 9612744
- [x] 5.6 Pozycje odłożone oznaczone jako deferred w `research.md` — 9612744
