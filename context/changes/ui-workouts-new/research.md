---
date: 2026-11-24T16:07:52+01:00
researcher: Claude (Opus 5.5) z radoslaw.baszko
git_commit: 0443d76
branch: main
repository: runlog
topic: "Audyt UI widoku /workouts/new wg /10x-ui (tokeny, komponenty, stany)"
tags: [research, ui, design-tokens, shadcn, tailwind, workouts, form]
status: complete
last_updated: 2026-11-24
last_updated_by: Claude (Opus 5.5)
last_updated_note: "Po implementacji: status zarzutów pod ## Charges, rozstrzygnięcia w Open Questions"
---

# Research: Audyt UI widoku /workouts/new

**Date**: 2026-11-24T16:07:52+01:00
**Researcher**: Claude (Opus 5.5) z radoslaw.baszko
**Git Commit**: 0443d76 (drzewo robocze czyste poza tym folderem zmiany)
**Branch**: main
**Repository**: runlog

## Research Question

Audyt UI widoku `/workouts/new` zgodnie z `/10x-ui`, w dwóch kierunkach:
(a) od źródła do widoków: `src/styles/global.css` i `src/components/ui`, czyli użycia tokenów i importy z `ui/` w widokach, także w auth i target-race, które dzielą `FormField`/`SubmitButton`/`ServerError`;
(b) od widoku do źródła: każdy literał w plikach widoku i token albo komponent, który powinien go pokryć.
Stany do sprawdzenia: fokus z klawiatury, disabled/pending, błąd pola, błąd serwera, wejście bez logowania, wejście z linku z `?error=`.
Wynik: 3–5 zarzutów.

## Summary

- **Tokeny są martwe.** W 20 przeskanowanych plikach `.astro`/`.tsx` (`src/pages` i `src/components` bez `ui/`) jest 0 użyć klas ról shadcn (`bg-primary`, `text-muted-foreground`, `border-input`...) i 181 trafień literałów kolorów. Na ścieżce `/workouts/new` jest ich 40. Wartości `:root` to jasna, neutralna paleta startera (`global.css:6-39`), a strony mają ciemne tło `bg-cosmic` z hexami (`global.css:113-115`). Klasa `.dark` nie jest włączana w żadnym pliku `src/` (grep: 0 trafień).
- **Komponenty `ui/` prawie nieużywane.** `src/components/ui/` zawiera tylko `button.tsx` i `LibBadge.astro`. Jedyny import z `ui/` w przeskanowanych plikach to `SubmitButton.tsx:3`, który nadpisuje kolory wariantu (`SubmitButton.tsx:18`). Pola formularza są pisane ręcznie w `auth/FormField.tsx`, którego używają 4 formularze.
- **Stan ładowania prawdopodobnie nigdy się nie pokazuje.** `SubmitButton` opiera spinner i `disabled` na `useFormStatus` (`SubmitButton.tsx:12,17`). Formularz wysyła się jednak natywnie na URL-string (`WorkoutForm.tsx:17`). To wniosek z semantyki React 19, do potwierdzenia w przeglądarce (zob. Open Questions).
- **Błędy pól nie są powiązane z polami** (brak `aria-invalid`/`aria-describedby`). Komunikat `?error=` wyświetla dowolny tekst z URL. `lang="en"` przy polskim UI.
- **Ryzyko zakresu potwierdzone.** `FormField`, `SubmitButton` i `ServerError` importują `SignInForm`, `SignUpForm`, `TargetRaceForm` i `WorkoutForm`. `ServerError` jest też w 3 stronach `.astro`. `Topbar` jest na 5 stronach plus w `Welcome`. `bg-cosmic` jest na 9 stronach/komponentach.

## Charges

| #   | Kategoria                                                   | Dowód (plik:linia)                                                                                                                                                                                                                                                                                                                                                                                                                                             | Wpływ na użytkownika                                                                                                                                                                                                                                                                                                                                 |
| --- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1  | Brakujące tokeny                                            | `src/styles/global.css:6-39` (jasne `:root`), `:113-115` (`bg-cosmic` z hexami), `:119` (`outline-ring/50`); literały: `src/pages/workouts/new.astro:13,17,18,23`, `src/components/auth/FormField.tsx:7,44,48,63,69`, `src/components/auth/SubmitButton.tsx:18,22`, `src/components/auth/ServerError.tsx:11`, `src/components/Topbar.astro:5,8,10,13,16,20,28,30,33`                                                                                           | Kolor „primary” istnieje w trzech odcieniach (`purple-600` przycisk, `purple-400` ring, `purple-300` linki), a każdy komponent shadcn dodany bez nadpisań dostaje `bg-primary` = prawie czarny (`oklch(0.205 0 0)`) na ciemnym tle. Biegacz widzi więc niespójne kolory, a każdy nowy element wygląda obco albo wymaga kolejnego literału.           |
| C2  | Brakujący wspólny komponent                                 | `src/components/auth/FormField.tsx:6-7,44-65` (ręczny `label`+`input` zamiast shadcn `Label`/`Input`); `src/pages/workouts/new.astro:17` (ręczna karta `div` zamiast `Card`); `src/components/auth/SubmitButton.tsx:18` (nadpisanie wariantu `Button`); komponenty formularza leżą w `auth/`, choć używają ich też `workouts/` i `target-race/`                                                                                                                | Fokus, błąd i disabled są zaimplementowane osobno w każdym miejscu, więc każda poprawka stanów (C4) trzeba powtarzać ręcznie. Agent szukający pola formularza w `ui/` go nie znajdzie i napisze kolejne.                                                                                                                                             |
| C3  | Przypadkowa architektura (stan loading/pending)             | `src/components/auth/SubmitButton.tsx:12,17,20-24` (`useFormStatus`), `src/components/workouts/WorkoutForm.tsx:17` (`action="/api/workouts"` jako string), `src/components/hooks/useWorkoutForm.ts:38-42` (`preventDefault` tylko przy błędzie walidacji)                                                                                                                                                                                                      | Po kliknięciu „Zapisz trening” przycisk prawdopodobnie nie blokuje się i nie pokazuje „Zapisywanie...”. Biegacz na wolnym łączu nie widzi postępu i może kliknąć drugi raz, tworząc zdublowany trening.                                                                                                                                              |
| C4  | Brakujące tokeny / dostępność stanów (error, focus-visible) | `src/components/auth/FormField.tsx:49-65` (brak `aria-invalid`, `aria-describedby`), `:68-72` (komunikat błędu bez `id`), `:7` (`focus:outline-none` + ręczny ring), `:63` (`red-400`/`purple-400` zamiast `destructive`/`ring`); `src/components/auth/ServerError.tsx:11` (brak `role="alert"`); `src/pages/workouts/new.astro:23` i `src/components/Topbar.astro:10-34` (linki bez własnego stylu fokusu, tylko bazowe `outline-ring/50` z `global.css:119`) | Użytkownik czytnika ekranu nie dowie się, które pole jest błędne, ani nie usłyszy błędu serwera. Użytkownik klawiatury na linkach „Anuluj” i w Topbarze widzi szary obrys o połowicznej przezroczystości na ciemnym tle, czyli praktycznie nie wie, gdzie jest fokus.                                                                                |
| C5  | Przypadkowa architektura (wejścia do widoku)                | `src/pages/workouts/new.astro:9,21` → `ServerError` (treść `?error=` z URL wyświetlana bez whitelisty); `src/layouts/Layout.astro:14` (`lang="en"`); `src/components/Topbar.astro:21,28,31,34` (angielskie „Sign out”, „Not signed in”, „Sign in”, „Sign up” w polskim UI); `src/middleware.ts:18-20` + `src/pages/api/auth/signin.ts:19` (po zalogowaniu powrót na `/`, nie na `/workouts/new`)                                                               | Ktoś może wysłać link `/workouts/new?error=…` z dowolnym komunikatem wyglądającym jak błąd aplikacji, a stary błąd z URL wisi nad poprawionym formularzem aż do kolejnego wysłania. Czytnik ekranu czyta polski tekst angielskim głosem, a biegacz, który wszedł z linku bez sesji, po zalogowaniu ląduje na stronie startowej zamiast w formularzu. |

Sugerowane mapowanie na fazy `/10x-plan` (decyzja należy do planu): C1 → fazy „token values” i „one view”, C2 → „one view” (dodanie `input`, `label`, `card` przez `npx shadcn@latest add`), C3 i C4 → faza „states” (macierz 7 stanów). Z C5 w zakresie mieszczą się `lang` i polskie etykiety Topbara. Whitelista `?error=` i powrót po logowaniu to kandydaci na **deferred** lub osobną zmianę, bo dotykają auth.

### Status zarzutów po implementacji (2026-11-24)

- **C1:** naprawione dla ścieżki `/workouts/new` (fazy 2–3). **Deferred:** kolory wpisane na sztywno w pozostałych stronach i komponentach (`dashboard.astro`, `workouts/index.astro`, `target-race/*.astro`, `auth/*.astro`, `Welcome.astro`, `Banner.astro`, `SignUpForm.tsx`). Powód: zasada „jeden widok na zmianę”; każdy widok to osobna zmiana `/10x-ui`, która dopisuje swoje pliki do `GUARDED_FILES` w `scripts/check-ui-literals.mjs`.
- **C2:** naprawione (`Input`, `Label`, `Card`, domyślny `Button`). **Deferred:** przeniesienie `FormField`/`SubmitButton`/`ServerError` z `src/components/auth/`. Powód: tylko porządek katalogów, poza zakresem tej zmiany.
- **C3:** naprawione (`useSubmitPending` w 4 formularzach, faza 4).
- **C4:** naprawione (`aria-invalid`, `aria-describedby`, `role="alert"`, fokus `a`/`button` z `--ring`).
- **C5:** naprawione `lang="pl"` i polskie etykiety Topbara. **Deferred:** whitelista albo kody błędów zamiast tekstu w `?error=` , nieaktualny komunikat z `?error=` widoczny nad poprawionym formularzem aż do kolejnego wysłania oraz powrót na stronę docelową po logowaniu. Powód: zmiany w API (`api/workouts.ts`, `api/target-race.ts`, `api/auth/*`) i middleware, czyli poza zmianą UI. Kandydat na osobną zmianę.
- **Nowe po review (F7), deferred:** tłumaczenie stron i formularzy auth (`auth/*.astro`, `SignInForm.tsx`, `SignUpForm.tsx`, m.in. „Sign in”, „Signing in...”, „Create account”). Po zmianie na `<html lang="pl">` czytnik ekranu czyta te angielskie teksty z polską wymową. Powód odłożenia: tłumaczenie auth jest w „What We're NOT Doing” planu. Kandydat na osobną zmianę razem z C1 dla stron auth.

## Detailed Findings

### (a) Od źródła do widoków

- **Źródło wartości:** `src/styles/global.css`. `:root` w liniach 6-39 zawiera wyłącznie neutralne wartości startera shadcn (`--primary: oklch(0.205 0 0)` w l. 15, `--ring: oklch(0.708 0 0)` w l. 26, `--background: oklch(1 0 0)` w l. 8). `.dark` w liniach 41-74 ma wartości ciemne. `@theme inline` w liniach 76-111 publikuje je jako `--color-*` przez `var()`, poprawnie, bez surowych kolorów. `@custom-variant dark (&:is(.dark *))` jest w l. 4.
- **`.dark` jest nieaktywne:** grep po `src/` (`.astro`, `.tsx`, `.ts`) za `"dark"`, `class="dark`, `classList.*dark` i `.dark` zwrócił 0 trafień. Efektywnie obowiązuje jasne `:root`, a ciemny wygląd pochodzi wyłącznie z literałów.
- **`bg-cosmic`** (`global.css:113-115`) ma trzy hexy wpisane bezpośrednio w gradient, bez tokena. Używają go: `Welcome.astro:5`, `confirm-email.astro:22`, `signin.astro:9`, `signup.astro:9`, `dashboard.astro:8`, `target-race/edit.astro:50`, `target-race/index.astro:34`, `workouts/index.astro:33`, `workouts/new.astro:13`. To 9 miejsc.
- **`body`** dostaje `bg-background` (`global.css:122`), czyli biel z jasnego `:root`. Ciemne tło daje tylko wewnętrzny `div` z `bg-cosmic min-h-screen`. To wniosek: przy przewinięciu poza `div` albo overscrollu może prześwitywać biel. Nie zweryfikowano w przeglądarce.
- **Użycia tokenów i importy `ui/` w poszczególnych plikach** (skan regexem z `/10x-ui` rozszerzonym o `placeholder-`. Kolumna „literały” to liczba dopasowań `grep -o`. Kolumna „tokeny” to dopasowania `(bg|text|border|ring|outline|placeholder|from|to)-(primary|secondary|muted|accent|destructive|card|background|foreground|input|ring|border|popover)`):

  | Plik                                      | Literały | Tokeny | Import `ui/` |
  | ----------------------------------------- | -------- | ------ | ------------ |
  | components/Banner.astro                   | 9        | 0      | 0            |
  | components/Topbar.astro                   | 17       | 0      | 0            |
  | components/Welcome.astro                  | 40       | 0      | 0            |
  | components/auth/FormField.tsx             | 10       | 0      | 0            |
  | components/auth/PasswordToggle.tsx        | 2        | 0      | 0            |
  | components/auth/ServerError.tsx           | 3        | 0      | 0            |
  | components/auth/SignInForm.tsx            | 0        | 0      | 0            |
  | components/auth/SignUpForm.tsx            | 1        | 0      | 0            |
  | components/auth/SubmitButton.tsx          | 4        | 0      | 1            |
  | components/target-race/TargetRaceForm.tsx | 0        | 0      | 0            |
  | components/workouts/WorkoutForm.tsx       | 0        | 0      | 0            |
  | pages/auth/confirm-email.astro            | 7        | 0      | 0            |
  | pages/auth/signin.astro                   | 7        | 0      | 0            |
  | pages/auth/signup.astro                   | 7        | 0      | 0            |
  | pages/dashboard.astro                     | 17       | 0      | 0            |
  | pages/index.astro                         | 0        | 0      | 0            |
  | pages/target-race/edit.astro              | 7        | 0      | 0            |
  | pages/target-race/index.astro             | 24       | 0      | 0            |
  | pages/workouts/index.astro                | 20       | 0      | 0            |
  | pages/workouts/new.astro                  | 6        | 0      | 0            |
  | **Suma (20 plików)**                      | **181**  | **0**  | **1**        |

  Ścieżka `/workouts/new` (new.astro, WorkoutForm, FormField, SubmitButton, ServerError, Topbar) daje 40 dopasowań. To jest punkt odniesienia dla ponownych skanów po każdej fazie wizualnej. Uwaga: pre-audyt w `change.md` podawał liczbę **linii** z trafieniami (20). Obie liczby są poprawne, ale mierzą co innego.

- **Komponenty `ui/`:** `button.tsx` (shadcn new-york; fokus przez `focus-visible:ring-ring/50 focus-visible:ring-[3px]`, obsługuje `aria-invalid`) i `LibBadge.astro`. Brak `input`, `label` i `card`.

### (b) Od widoku do źródła

- `new.astro:13`: `bg-cosmic` → token tła strony (`--background` w ciemnym motywie albo gradient z tokenów).
- `new.astro:17`: `border-white/10 bg-white/10 text-white backdrop-blur-xl rounded-2xl` → `Card` z `bg-card text-card-foreground border-border`.
- `new.astro:18`: `from-blue-200 to-purple-200 bg-clip-text text-transparent` → `text-foreground` (albo gradient z tokenów, jeśli zostaje jako motyw; to decyzja do podjęcia w planie).
- `new.astro:23`: `text-purple-300` → `text-primary` / wariant `link` przycisku.
- `FormField.tsx:7`: `bg-white/10 text-white placeholder-white/40 focus:ring-2` → shadcn `Input` (`bg-input/30`, `placeholder:text-muted-foreground`, `focus-visible:ring-ring`).
- `FormField.tsx:44`: `text-blue-100/80` → `Label` z `text-muted-foreground`. `:48` `text-white/40` (ikona) → `text-muted-foreground`.
- `FormField.tsx:63`: `border-red-400/60 focus:ring-red-400` / `border-white/20 focus:ring-purple-400` → `aria-invalid:border-destructive` / `border-input focus-visible:ring-ring`.
- `FormField.tsx:69`: `text-red-300` → `text-destructive`.
- `SubmitButton.tsx:18`: `bg-purple-600 text-white hover:bg-purple-500` → domyślny wariant `Button` po ustawieniu `--primary` na fiolet. `:22` spinner `border-white/30 border-t-white` → `border-primary-foreground/30 border-t-primary-foreground`.
- `ServerError.tsx:11`: `border-red-500/30 bg-red-900/30 text-red-300` → `border-destructive/30 bg-destructive/10 text-destructive` (ewentualnie shadcn `Alert` z wariantem `destructive`).
- `Topbar.astro`: `border-white/10 bg-white/5 text-white/80` (l. 5), `text-blue-100/70` (l. 8, 28), `text-purple-300 hover:text-purple-100` (l. 10, 13, 16, 20, 30, 33) → `border-border bg-card/50 text-muted-foreground`, linki `text-primary hover:text-primary/80`.
- `WorkoutForm.tsx`: 0 literałów, bo cały wygląd pochodzi z komponentów `auth/`.

### Stany (macierz 7 stanów z `/10x-ui`, ocena na stan obecny)

| Stan           | Obecnie                                                                                                                                                          | Dowód                                                                   |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| default        | literały, bez tokenów                                                                                                                                            | tabela wyżej                                                            |
| hover          | jest (przycisk, linki), ale na literałach                                                                                                                        | `SubmitButton.tsx:18`, `Topbar.astro:10`                                |
| focus-visible  | inputy: `focus:` (nie `focus-visible:`) z ringiem purple/red; przycisk: token `ring` ze shadcn; linki: tylko bazowe `outline-ring/50` (szary 50% na ciemnym tle) | `FormField.tsx:7,63`, `button.tsx` (bazowe klasy cva), `global.css:119` |
| disabled       | zależny od `pending` z `useFormStatus` (zob. C3); inputy nie mają stanu disabled                                                                                 | `SubmitButton.tsx:17`                                                   |
| error (pole)   | czerwony tekst + ikona pod polem, bez powiązania ARIA                                                                                                            | `FormField.tsx:63,68-72`                                                |
| error (serwer) | blok z `?error=`, bez `role="alert"`, treść dowolna z URL                                                                                                        | `new.astro:9,21`, `ServerError.tsx:8-15`, `api/workouts.ts:11-13`       |
| empty          | N/A dla formularza: pola mają placeholdery, data domyślnie dziś                                                                                                  | `useWorkoutForm.ts:10-15`                                               |
| loading        | spinner w `SubmitButton`, prawdopodobnie nieosiągalny (C3)                                                                                                       | `SubmitButton.tsx:20-24`                                                |

### Wejścia do widoku

- **Bez logowania:** `middleware.ts:4` ma `/workouts` w `PROTECTED_ROUTES`, a `:18-20` przekierowuje na `/auth/signin` bez parametru powrotu. Po zalogowaniu `api/auth/signin.ts:19` przekierowuje na `/`. POST bez sesji: `api/workouts.ts:16-18` przekierowuje na signin. Surowy JSON się nie pojawia.
- **Z linku z `?error=`:** `new.astro:9` czyta parametr bez walidacji, `:21` przekazuje go do `ServerError`, który renderuje go jako tekst. React escapuje treść, więc nie ma XSS; jest za to możliwość podszycia się pod komunikat aplikacji. Wszystkie komunikaty, które serwer faktycznie wysyła, są stałe albo pochodzą ze schematu zod (`api/workouts.ts:9,29,34`), więc whitelista albo kody błędów są wykonalne.
- **Język:** `Layout.astro:14` `lang="en"`. Treść widoku jest po polsku (`new.astro:19`, `WorkoutForm.tsx:21-72`), a Topbar miesza oba języki.

## Code References

- `src/styles/global.css:6-39` - jasne wartości `:root` (aktywne)
- `src/styles/global.css:41-74` - wartości `.dark` (nieaktywne)
- `src/styles/global.css:76-111` - `@theme inline`, poprawne publikowanie przez `var()`
- `src/styles/global.css:113-115` - `bg-cosmic` z hexami
- `src/styles/global.css:117-124` - `@layer base`: `outline-ring/50`, `bg-background`
- `src/pages/workouts/new.astro:9-28` - widok, odczyt `?error=`, ręczna karta
- `src/components/workouts/WorkoutForm.tsx:17` - natywny POST na URL-string
- `src/components/hooks/useWorkoutForm.ts:38-42` - `preventDefault` tylko przy błędzie
- `src/components/auth/FormField.tsx:6-77` - ręczne pole formularza
- `src/components/auth/SubmitButton.tsx:12-31` - `useFormStatus`, nadpisanie `Button`
- `src/components/auth/ServerError.tsx:7-15` - blok błędu serwera
- `src/components/Topbar.astro:5-37` - nawigacja na literałach, mieszane języki
- `src/components/ui/button.tsx` - jedyny komponent shadcn
- `src/layouts/Layout.astro:14` - `lang="en"`
- `src/middleware.ts:4,18-20` - ochrona tras
- `src/pages/api/workouts.ts:11-13,16-18` - redirect z `?error=`, POST bez sesji
- `src/pages/api/auth/signin.ts:19` - redirect po logowaniu na `/`

## Architecture Insights

- Repo pasuje do wariantu **„świeży starter z martwym plikiem tokenów”**: tokeny i `@theme inline` są poprawnie zbudowane, ale żaden z 20 przeskanowanych plików widoków ich nie czyta. Faza 1 to przeniesienie obecnego ciemnego i fioletowego wyglądu do tokenów, nie wybór nowego motywu. Dwie opcje dla planu: (1) przestawić wartości `:root` na ciemne, bo aplikacja nie ma przełącznika motywu; (2) włączyć `class="dark"` na `<html>` i ustawić fiolet w `.dark`. Opcja 2 zachowuje jasny motyw na przyszłość.
- Współdzielone komponenty formularza leżą w `auth/` z przyczyn historycznych (zob. niżej). Ich przeniesienie albo zastąpienie shadcn `Input`/`Label` dotyka 4 formularzy.
- `CLAUDE.md` i `AGENTS.md` nie zawierają reguł UI (grep po `token`, `arbitrary`, `style`: brak trafień w AGENTS.md; w CLAUDE.md tylko ogólna wzmianka o shadcn w l. 46 i `cn()` w l. 45). Nic nie zachęca do literałów, ale też nic ich nie zabrania.

## Historical Context (from prior changes)

- `context/archive/2026-11-23-log-workouts/plan.md:14` - opisuje styl jako „ciemne cosmic tło, karty `bg-white/10`” i odnotowuje „UI dotąd po angielsku”. To potwierdzone źródło mieszanki języków (C5).
- `context/archive/2026-11-23-log-workouts/plan.md:224` - świadoma decyzja: „Reużyj `FormField`, `SubmitButton`, `ServerError` z `src/components/auth/` (bez przenoszenia ich w tej zmianie)”. Przeniesienie zostało odłożone, nie odrzucone (C2).
- `context/archive/2026-11-23-log-workouts/plan.md:226-230` oraz `context/archive/2026-11-24-set-target-race/plan.md:181` - `FormField` był dwukrotnie rozszerzany o propsy (`inputMode`/`max`, potem `min`). Rośnie przez dopisywanie, zamiast korzystać z natywnych propsów `Input`.

## Related Research

Nie dotyczy: brak wcześniejszych `research.md` o UI w `context/changes/**` ani `context/archive/**`.

## Open Questions

> Aktualizacja 2026-11-24 po implementacji (`plan.md`, Progress fazy 1–5): pierwsze cztery punkty są rozstrzygnięte, ostatni pozostaje otwarty.

- **C3 do potwierdzenia w przeglądarce:** w React 19 `useFormStatus` raportuje `pending` dla formularzy, których `action` jest funkcją (transition Reacta). Przy `action` jako URL-stringu przeglądarka wysyła formularz natywnie i, zgodnie z tym rozumieniem, `pending` zostaje `false`. Nie uruchamiałem aplikacji. Weryfikacja: throttling sieci w DevTools i kliknięcie „Zapisz trening”. Jeśli spinner się nie pojawia, C3 jest potwierdzone. **Rozstrzygnięte częściowo:** zachowania sprzed zmiany nie sprawdzono w przeglądarce. Po zastąpieniu `useFormStatus` hookiem `useSubmitPending` blokada i spinner działają (ręczne sprawdzenie 4.6 przy „Slow 3G”, także 4.8 w pozostałych formularzach).
- **`placeholder-white/40`** (`FormField.tsx:7`): nie zweryfikowałem, czy ta składnia generuje CSS w Tailwind 4. Przy przejściu na shadcn `Input` problem znika. **Rozstrzygnięte:** `FormField` używa `Input` z `placeholder:text-muted-foreground` (faza 3), więc klasy już nie ma.
- **Decyzja produktowa dla planu:** czy zmiana tokenów (globalna) i komponentów `auth/` ma objąć też auth i target-race (zmienią się wizualnie), czy plan ogranicza się do `/workouts/new` z wyraźną listą widoków dotkniętych pośrednio. **Rozstrzygnięte w planie:** wspólne komponenty i tokeny zmieniają się wszędzie, strony nie; widoki dotknięte pośrednio sprawdzone ręcznie (3.5).
- **Biel `body` przy overscrollu:** wniosek z kodu, niezweryfikowany wizualnie. **Rozstrzygnięte:** `<html class="dark">` daje `body` ciemne `--background`; sprawdzone ręcznie (1.5).
- **Kontrast tokenów (otwarte):** `--link` (purple-300) i `--muted-foreground` (blue-100 z 75% krycia) na `--background`/`--card` przejęto z wyglądu sprzed zmiany bez pomiaru WCAG. Do zmierzenia przy kolejnej zmianie UI albo w review.
