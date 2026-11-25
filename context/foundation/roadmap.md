---
project: RunLog
version: 1
status: draft
created: 2026-11-17
updated: 2026-11-25
prd_version: 1
main_goal: speed
top_blocker: time
milestone_id: first-readiness-score
milestone_seq: 1
milestone_status: done
---

# Roadmap: RunLog

> Derived from `context/foundation/prd.md` (v1) + auto-researched codebase baseline.
> Edit-in-place; the next milestone continues this file. Archive only when an independent roadmap replaces it.
> Slices below are listed in dependency order. The "At a glance" table is the index.

## Milestone

**M-1: Pierwsza ocena gotowości** — Status: done

- **Intent:** Biegacz przechodzi cały przepływ pierwszej sesji z PRD (konto → bieg docelowy → treningi → punktowa ocena gotowości z uzasadnieniem), a jego dane pozostają wyłącznie jego — łącznie z możliwością ich usunięcia.
- **Source materials:** `context/foundation/prd.md` (v1)
- **Done when:** every S-NN below is `done`.
- **Scope anchors:** FR-001, FR-002, FR-003, FR-004, FR-006, FR-007, FR-008, FR-009, FR-011, FR-012 (wszystkie wymagania konieczne); US-01; NFR: ocena < 1 s, używalność na telefonie, usunięcie danych z kontem.

## Vision recap

Biegacz ultra przed zawodami nie wie, czy dotychczasowe treningi wystarczą do ukończenia biegu o konkretnym dystansie i przewyższeniu, a błędna ocena kończy się nieukończeniem zawodów, kontuzją lub złym wyborem biegu. RunLog sprowadza gotowość do konkretnego biegu do kilku jawnych reguł: porównuje ręcznie wpisane treningi z ostatnich 12 tygodni z parametrami biegu i daje powtarzalny wynik 0–100 z krótkim uzasadnieniem.

## North star

**S-03: Biegacz widzi punktową ocenę gotowości do biegu docelowego z uzasadnieniem** — to ten wycinek sprawdza, czy produkt w ogóle ma sens; przy celu „szybkość” stawiamy go zaraz po dwóch wycinkach, które dostarczają mu danych.

> „Gwiazda przewodnia” (north star) oznacza tu najmniejszy przepływ end-to-end, którego dowiezienie udowadnia główną hipotezę produktu — dlatego stoi tak wcześnie, jak pozwalają zależności: wszystko inne ma znaczenie tylko wtedy, gdy to działa.

## At a glance

| ID   | Change ID              | Outcome (user can …)                                                                           | Prerequisites | PRD refs               | Status |
| ---- | ---------------------- | ---------------------------------------------------------------------------------------------- | ------------- | ---------------------- | ------ |
| S-01 | log-workouts           | dodać trening i zobaczyć listę swoich treningów z oznaczeniem tych liczonych do oceny          | —             | FR-003, FR-004         | done   |
| S-02 | set-target-race        | wpisać bieg docelowy (dystans, przewyższenie, data)                                            | —             | FR-008                 | done   |
| S-03 | readiness-score        | zobaczyć punktową ocenę gotowości z mocnymi stronami i brakami                                 | S-01, S-02    | US-01, FR-009          | done   |
| S-04 | edit-delete-workouts   | poprawić lub usunąć trening, a ocena gotowości się aktualizuje                                 | S-01          | FR-006, FR-007, US-01  | done   |
| S-05 | protected-pages-return | trafić na logowanie przy wejściu na chronioną stronę i po zalogowaniu wrócić tam, gdzie chciał | —             | FR-001, FR-002, FR-011 | done   |
| S-06 | delete-account         | usunąć swoje konto wraz ze wszystkimi swoimi danymi                                            | S-01, S-02    | FR-012                 | done   |

## Streams

Navigation aid — groups items that share a Prerequisites chain. Canonical ordering still lives in the dependency graph below; this table is the proposed reading order across parallel tracks.

| Stream | Theme              | Chain           | Note                                                                                                    |
| ------ | ------------------ | --------------- | ------------------------------------------------------------------------------------------------------- |
| A      | Treningi           | `S-01` → `S-04` | Najpierw dodawanie i lista — dostarcza danych do oceny; edycja/usuwanie po nich.                        |
| B      | Ocena gotowości    | `S-02` → `S-03` | Ścieżka do gwiazdy przewodniej; `S-03` dołącza do Stream A przy `S-01`.                                 |
| C      | Konto i prywatność | `S-05` → `S-06` | `S-05` niezależny od reszty; `S-06` dołącza do Stream A i B przy `S-01`, `S-02` (musi usuwać ich dane). |

## Baseline

What's already in place in the codebase as of `2026-11-17` (auto-researched + user-confirmed).
Foundations below assume these are present and do NOT re-scaffold them.

- **Frontend:** present — Astro 7 SSR + React 19 islands + Tailwind 4, shadcn/ui (na razie tylko `button`); strony `index`, `dashboard`, `auth/*`.
- **Backend / API:** partial — tylko trasy auth (`src/pages/api/auth/{signin,signup,signout}.ts`); brak tras domenowych.
- **Data:** absent — Supabase skonfigurowany (`supabase/config.toml`), ale brak migracji i tabel.
- **Auth:** partial — rejestracja, logowanie, wylogowanie, potwierdzanie e-maila i middleware chroniące `/dashboard` (`src/middleware.ts`); brak powrotu na docelową stronę po zalogowaniu i usuwania konta.
- **Deploy / infra:** present — Cloudflare Workers + Workers Builds (auto-deploy z `main`), CI w GitHub Actions (lint, build, smoke).
- **Observability:** partial — logi Workers włączone (`wrangler.jsonc` → `observability`); brak śledzenia błędów.
- **Testy:** absent — brak runnera testów jednostkowych.

## Foundations

Brak osobnych fundamentów w tym kamieniu milowym. Każdy brakujący element techniczny wchodzi w pierwszym wycinku, który go potrzebuje:

- tabele danych z izolacją per biegacz — w `S-01` (treningi) i `S-02` (bieg docelowy),
- runner testów jednostkowych i weryfikacja reguły na przykładzie referencyjnym — w `S-03`,
- uzupełnienie ochrony stron i powrotu po logowaniu — w `S-05`.

Wydzielenie ich wcześniej nie odblokowałoby żadnego wycinka, którego nie da się zaplanować bez nich, a przy celu „szybkość” kosztowałoby dodatkowy cykl planowania.

## Slices

### S-01: Dodawanie treningów i ich lista

- **Outcome:** user can dodać trening (data, dystans, czas, przewyższenie) i zobaczyć listę swoich treningów — najnowsze na górze — z oznaczeniem tych, które liczą się do oceny gotowości (ostatnie 12 tygodni).
- **Change ID:** log-workouts
- **PRD refs:** FR-003, FR-004
- **Prerequisites:** —
- **Parallel with:** S-02, S-05
- **Blockers:** —
- **Unknowns:**
  - Czy data treningu jest polem obowiązkowym (PRD wymienia „m.in. dystans, czas, przewyższenie”, a okno 12 tygodni wymaga daty)? — Owner: user. Block: no.
  - Czy można wpisać trening z datą w przyszłości? — Owner: user. Block: no.
- **Risk:** Pierwsze dane domenowe w aplikacji — tu powstaje wzorzec izolacji danych biegacza, który powielą kolejne wycinki; błąd w nim narusza guardrail prywatności.
- **Status:** done

### S-02: Bieg docelowy

- **Outcome:** user can wpisać bieg docelowy (dystans, przewyższenie, data biegu), zobaczyć go i zmienić.
- **Change ID:** set-target-race
- **PRD refs:** FR-008
- **Prerequisites:** —
- **Parallel with:** S-01, S-04, S-05
- **Blockers:** —
- **Unknowns:**
  - Czy biegacz ma jeden bieg docelowy naraz (nowy zastępuje poprzedni)? PRD mówi o „biegu docelowym” w liczbie pojedynczej. — Owner: user. Block: no.
- **Risk:** Mały wycinek, ale jego model (jeden bieg vs wiele) przesądza o kształcie oceny w `S-03` — decyzję warto podjąć świadomie w `/10x-plan`.
- **Status:** done

### S-03: Ocena gotowości

- **Outcome:** user can otworzyć ocenę gotowości i zobaczyć wynik 0–100 z kategorią („Niegotowy” / „W trakcie przygotowań” / „Gotowy”) oraz uzasadnieniem (mocne strony i braki); przy < 4 tygodniach danych albo bez biegu docelowego widzi odpowiedni komunikat zamiast wyniku.
- **Change ID:** readiness-score
- **PRD refs:** US-01, FR-009
- **Prerequisites:** S-01, S-02
- **Parallel with:** S-04, S-05, S-06
- **Blockers:** —
- **Unknowns:**
  - Jak liczymy „tydzień” w oknie 12 tygodni — tydzień kalendarzowy czy 7-dniowe odcinki wstecz od dnia oceny? Wpływa na regularność i „4 najmocniejsze tygodnie”. — Owner: user. Block: no.
  - Jaki próg oznacza „bieg płaski (przewyższenie ≈ 0)”? — Owner: user. Block: no.
- **Risk:** Rdzeń produktu i najwięcej logiki: wynik musi być powtarzalny, dla przykładu referencyjnego dawać dokładnie 85 i pojawiać się w < 1 s — dlatego reguła wymaga testów jednostkowych opartych na przykładzie z PRD.
- **Status:** done

### S-04: Edycja i usuwanie treningów

- **Outcome:** user can poprawić lub usunąć swój trening, a ocena gotowości od razu uwzględnia zmianę.
- **Change ID:** edit-delete-workouts
- **PRD refs:** FR-006, FR-007, US-01
- **Prerequisites:** S-01
- **Parallel with:** S-02, S-03, S-05, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Niskie ryzyko; PRD świadomie akceptuje, że edycja i usuwanie zmieniają ocenę bez śladu — nie budujemy historii zmian.
- **Status:** done

### S-05: Dostęp do chronionych stron i powrót po logowaniu

- **Outcome:** user can założyć konto, zalogować się i wylogować, a niezalogowany przy wejściu na listę treningów, bieg lub ocenę trafia na logowanie i po nim wraca na stronę, na którą chciał wejść.
- **Change ID:** protected-pages-return
- **PRD refs:** FR-001, FR-002, FR-011
- **Prerequisites:** —
- **Parallel with:** S-01, S-02, S-03, S-04, S-06
- **Blockers:** —
- **Unknowns:** —
- **Risk:** Rejestracja, logowanie i wylogowanie już działają (Baseline); wycinek domyka zachowanie opisane w PRD `## Access Control` i obejmuje nowe strony z `S-01`–`S-03` — jeśli te jeszcze nie istnieją, wystarczy reguła dla przyszłych stron.
- **Status:** done

### S-06: Usunięcie konta

- **Outcome:** user can usunąć swoje konto, a wraz z nim wszystkie swoje treningi i bieg docelowy.
- **Change ID:** delete-account
- **PRD refs:** FR-012
- **Prerequisites:** S-01, S-02
- **Parallel with:** S-03, S-04, S-05
- **Blockers:** —
- **Unknowns:**
  - Czy usunięcie wymaga dodatkowego potwierdzenia (np. wpisania hasła lub e-maila)? — Owner: user. Block: no.
- **Risk:** Operacja nieodwracalna; musi usunąć dane ze wszystkich tabel z `S-01` i `S-02` — dlatego stoi po nich, a nie na początku.
- **Status:** done

## Backlog Handoff

| Roadmap ID | Change ID              | Suggested issue title                                | Ready for `/10x-plan` | Notes           |
| ---------- | ---------------------- | ---------------------------------------------------- | --------------------- | --------------- |
| S-01       | log-workouts           | Dodawanie treningów i lista z oznaczeniem okna oceny | —                     | Zrobione (done) |
| S-02       | set-target-race        | Wpisanie biegu docelowego                            | —                     | Zrobione (done) |
| S-03       | readiness-score        | Ocena gotowości 0–100 z uzasadnieniem                | —                     | Zrobione (done) |
| S-04       | edit-delete-workouts   | Edycja i usuwanie treningów                          | —                     | Zrobione (done) |
| S-05       | protected-pages-return | Ochrona stron i powrót po logowaniu                  | —                     | Zrobione (done) |
| S-06       | delete-account         | Usunięcie konta wraz z danymi                        | —                     | Zrobione (done) |

## Open Roadmap Questions

PRD nie ma otwartych pytań (`## Open Questions`: „Brak otwartych pytań”). Pytania przekrojowe wykryte przy dekompozycji:

1. **Co pokazuje ocena, gdy data biegu docelowego już minęła?** PRD opisuje tylko czas do startu ≥ 0. — Owner: user. Block: S-02, S-03 (nieblokujące — rozstrzygnąć w `/10x-plan`).
2. **Jak sprawdzamy używalność na telefonie (NFR)?** Dotyczy każdego wycinka z interfejsem; warto ustalić jedną listę kontrolną zamiast decydować per wycinek. — Owner: user. Block: roadmap-wide (nieblokujące).

## Parked

- **Sortowanie treningów (FR-005)** — Why parked: PRD §Non-Goals, nice-to-have; w MVP najnowsze treningi domyślnie na górze.
- **Reset hasła (FR-010)** — Why parked: PRD §Non-Goals, nice-to-have.
- **Integracje z serwisami i urządzeniami, import treningów** — Why parked: PRD §Non-Goals; treningi tylko ręcznie.
- **Plan treningowy i porady** — Why parked: PRD §Non-Goals.
- **Trener, admin, katalog biegów** — Why parked: PRD §Non-Goals; przesunięte do v2.
- **Prognoza czasu ukończenia, ocena zdrowia/ryzyka kontuzji** — Why parked: PRD §Non-Goals.
- **Historia i porównanie ocen gotowości** — Why parked: PRD §Success Criteria (Secondary) mówi wprost „bez porównania z wcześniejszymi ocenami”.
- **Śledzenie błędów (error tracking)** — Why parked: Baseline ma logi Workers; PRD nie wymaga więcej, a cel „szybkość” odkłada to poza MVP.

## Milestone History

- **M-1: Pierwsza ocena gotowości** (`first-readiness-score`) — closed 2026-11-25. Biegacz przechodzi cały przepływ pierwszej sesji (konto → bieg docelowy → treningi → ocena gotowości z uzasadnieniem), może poprawiać i usuwać treningi oraz usunąć konto wraz z danymi; wszystkie wymagania konieczne z PRD v1 dowiezione (S-01–S-06).

## Done

- **S-01: user can dodać trening (data, dystans, czas, przewyższenie) i zobaczyć listę swoich treningów — najnowsze na górze — z oznaczeniem tych, które liczą się do oceny gotowości (ostatnie 12 tygodni).** — Archived 2026-11-23 → `context/archive/2026-11-23-log-workouts/`. Lesson: —.
- **S-02: user can wpisać bieg docelowy (dystans, przewyższenie, data biegu), zobaczyć go i zmienić.** — Archived 2026-11-24 → `context/archive/2026-11-24-set-target-race/`. Lesson: —.
- **S-03: user can otworzyć ocenę gotowości i zobaczyć wynik 0–100 z kategorią („Niegotowy” / „W trakcie przygotowań” / „Gotowy”) oraz uzasadnieniem (mocne strony i braki); przy < 4 tygodniach danych albo bez biegu docelowego widzi odpowiedni komunikat zamiast wyniku.** — Archived 2026-11-25 → `context/archive/2026-11-25-readiness-score/`. Lesson: —.
- **S-05: user can założyć konto, zalogować się i wylogować, a niezalogowany przy wejściu na listę treningów, bieg lub ocenę trafia na logowanie i po nim wraca na stronę, na którą chciał wejść.** — Archived 2026-11-25 → `context/archive/2026-11-25-protected-pages-return/`. Lesson: —.
- **S-04: user can poprawić lub usunąć swój trening, a ocena gotowości od razu uwzględnia zmianę.** — Archived 2026-11-25 → `context/archive/2026-11-25-edit-delete-workouts/`. Lesson: —.
- **S-06: user can usunąć swoje konto, a wraz z nim wszystkie swoje treningi i bieg docelowy.** — Archived 2026-11-25 → `context/archive/2026-11-25-delete-account/`. Lesson: —.
