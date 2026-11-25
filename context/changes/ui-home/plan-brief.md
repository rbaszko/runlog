# Strona startowa RunLog z logo biegowym: plan brief

> Full plan: `context/changes/ui-home/plan.md`

## What & Why

Strona startowa `/` to wciąż strona startera: angielski opis „production-ready starter”, przyciski „Sign In/Sign Up”, karty o funkcjach startera i dekoracyjne „kosmiczne” plamy. Nie mówi nic o RunLog. Zastępujemy ją stroną z logo, nazwą i jednym zdaniem o produkcie, a logowanie zostaje w prawym górnym rogu.

## Starting Point

`Welcome.astro` ma 40 literałów i 0 tokenów. Topbar dla niezalogowanego pokazuje po lewej „Niezalogowany”, a po prawej linki logowania. Favicon to ikona startera. Zalogowani na `/` są już przekierowywani na `/workouts`, więc stronę widzą tylko niezalogowani.

## Desired End State

Niezalogowany widzi na `/` gradient `bg-cosmic`, Topbar z logo i „RunLog” po lewej oraz „Zaloguj się / Załóż konto” po prawej, a na środku „RunLog”, pod nim szeroka ilustracja (pasmo gór z trasą i flagą mety) i zdanie „Sprawdź, czy Twoje treningi wystarczą na wybrany bieg.” Karta przeglądarki ma nowy favicon. Strona jest na tokenach i pod kontrolą `lint:ui`.

## Key Decisions Made

| Decision               | Choice                                                                                             | Why (1 sentence)                                               | Source     |
| ---------------------- | -------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- | ---------- |
| Układ                  | Logowanie w prawym górnym rogu, na środku nazwa, ilustracja i hasło                                | Kierunek wskazany przez użytkownika                            | Użytkownik |
| Grafika pod nazwą      | Szeroka ilustracja `HomeIllustration.astro` (zmienione w fazie 2; pierwotnie logo 96 px nad nazwą) | Wybór użytkownika po akceptacji faviconu                       | Użytkownik |
| Motyw logo             | Profil góry ze ścieżką i punktem mety                                                              | Pasuje do biegów ultra z przewyższeniem, czytelny jako favicon | Plan       |
| Hasło                  | Jedno zdanie z wizji PRD                                                                           | Nowa osoba wie, po co się rejestrować                          | Plan       |
| Favicon                | `favicon.svg` z logo, `favicon.png` usunięty                                                       | Spójna marka w karcie przeglądarki                             | Plan       |
| Tło                    | Tylko `bg-cosmic`, bez plam i gwiazd                                                               | Spójne z resztą aplikacji, zero literałów                      | Plan       |
| Topbar niezalogowanego | Logo i „RunLog” (link do `/`) zamiast „Niezalogowany”                                              | Klasyczny nagłówek: marka po lewej, logowanie po prawej        | Plan       |

## Scope

**In scope:**

- `Logo.astro` (tokeny), `public/favicon.svg`, `Layout.astro`, usunięcie `favicon.png`
- Nowy `Welcome.astro`, wariant Topbara dla niezalogowanych
- `/dev/ui` (logo), zrzuty `/`, `GUARDED_FILES`, smoke readonly, `CLAUDE.md`

**Out of scope:**

- Topbar zalogowanych, strony logowania i rejestracji, `public/template.png`
- Zewnętrzne grafiki (logo to ręczny SVG)

## Architecture / Approach

`Logo.astro` to inline SVG z klasami `fill-primary` i `stroke-link`, więc kolory biorą się z tokenów `.dark`. Używa go `Topbar.astro` (marka dla niezalogowanych); `Welcome.astro` używa szerokiej ilustracji `HomeIllustration.astro` na tych samych tokenach. `favicon.svg` powtarza geometrię ze stałymi kolorami hex, bo przeglądarka nie stosuje do niego CSS strony; ich źródło zapisuje `tokens.md`.

## Phases at a Glance

| Phase              | What it delivers                                            | Key risk                      |
| ------------------ | ----------------------------------------------------------- | ----------------------------- |
| 1. Logo i favicon  | `Logo.astro`, `favicon.svg`, logo na `/dev/ui`              | Logo nieczytelne w 24 px      |
| 2. Strona startowa | Nowy `Welcome.astro`, Topbar niezalogowanego, zrzuty        | Pusta strona na dużym ekranie |
| 3. Utrwalenie      | `lint:ui` 15 plików, smoke bez tekstu startera, `CLAUDE.md` | Brak                          |

**Prerequisites:** lokalny Supabase do pełnego smoke.
**Estimated effort:** 1 sesja, 3 małe fazy.

## Open Risks & Assumptions

- Ocena logo jest subiektywna; faza 1 kończy się ręczną akceptacją na `/dev/ui` przed użyciem na stronie.
- Przeglądarki mogą trzymać stary favicon w cache.

## Success Criteria (Summary)

- Nowa osoba na `/` widzi RunLog, logo i do czego służy aplikacja, po polsku.
- Logowanie jest tam, gdzie się go spodziewa: w prawym górnym rogu.
- `lint:ui` i smoke nie pozwolą wrócić stronie startera.
