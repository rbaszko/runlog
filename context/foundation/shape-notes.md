---
project: "RunLog"
context_type: greenfield
created: 2026-11-12
updated: 2026-11-12
product_type: web-app
target_scale:
  users: medium
timeline_budget:
  mvp_weeks: 3
  hard_deadline: 2027-01-10
  after_hours_only: true
checkpoint:
  current_phase: 8
  phases_completed: [1, 2, 3, 4, 5, 6, 7]
  gray_areas_resolved:
    - topic: "moment of use"
      decision: "before signing up for a race, during preparation, and right before the start"
    - topic: "primary persona"
      decision: "experienced ultra runner; mainly when preparing for the first start on a new distance"
    - topic: "insight"
      decision: "readiness is about a specific race, not general fitness; it can be reduced to a few rules"
    - topic: "auth strategy"
      decision: "email + password registration and login"
    - topic: "roles"
      decision: "flat model, private data per runner; admin panel deferred to v2"
    - topic: "target race source"
      decision: "runner enters the target race manually; no race catalog in MVP"
    - topic: "MVP timeline"
      decision: "first flow shippable within 3 weeks of after-hours work"
    - topic: "secondary success criterion"
      decision: "updated readiness after each new training; no comparison with earlier scores (resolves tension with accepted edit/delete risk)"
  frs_drafted: 11
  quality_check_status: accepted
---

# Shape Notes

## Seed idea

> Aplikacja webowa przeznaczona dla biegaczy ultra, umożliwiająca monitorowanie treningów oraz ocenę gotowości do ukończenia planowanego biegu. Użytkownik po rejestracji i zalogowaniu będzie mógł dodawać, przeglądać, sortować, edytować i usuwać swoje treningi, zapisując m.in. dystans, czas i przewyższenie. Na podstawie historii treningów oraz parametrów biegu docelowego (dystans i przewyższenie) aplikacja będzie wyliczać wskaźnik gotowości zawodnika. Wynik zostanie przedstawiony w formie punktowej wraz z krótkim uzasadnieniem wskazującym mocne strony przygotowania oraz potencjalne braki. MVP będzie opierać ocenę na zdefiniowanych regułach biznesowych, bez integracji z zewnętrznymi serwisami typu Garmin czy Strava.

## Vision & Problem Statement

Biegacz ultra przed zawodami często nie wie, czy jego dotychczasowe treningi są wystarczające do ukończenia biegu o określonym dystansie i przewyższeniu. Obecnie ocenia swoją gotowość głównie na podstawie własnego doświadczenia, statystyk treningowych lub porad innych osób, a błędna ocena może prowadzić do nieukończenia zawodów, kontuzji albo wyboru biegu niedopasowanego do aktualnej formy.

Insight: gotowość dotyczy konkretnego biegu (jego dystansu i przewyższenia), a nie ogólnej formy; da się ją sprowadzić do kilku reguł.

## User & Persona

**Primary persona:** doświadczony biegacz ultra z historią startów.

- **Kiedy sięga po produkt:** głównie przy przygotowaniach do pierwszego startu na nowym dystansie. Momenty użycia: przed zapisaniem się na bieg, w trakcie przygotowań, tuż przed startem.
- **Co robi dziś:** ocenia gotowość na podstawie własnego doświadczenia, statystyk treningowych lub porad innych osób.
- **Koszt błędu:** nieukończenie zawodów, kontuzja albo wybór biegu niedopasowanego do aktualnej formy.

## Success Criteria

MVP flow (pierwsza sesja):

1. Biegacz wchodzi na stronę.
2. Zakłada konto / loguje się.
3. Wpisuje bieg docelowy (sam podaje jego parametry; w MVP nie ma katalogu biegów).
4. Ręcznie dodaje podstawowe dane o ostatnich treningach.
5. Aplikacja analizuje dystans i przewyższenie.
6. Biegacz widzi prosty wynik gotowości do wybranego biegu z krótkim uzasadnieniem.

### Primary
- Biegacz przechodzi powyższy przepływ od początku do końca i otrzymuje punktowy wynik gotowości do wpisanego biegu wraz z krótkim uzasadnieniem.

### Secondary
- Biegacz widzi zaktualizowaną ocenę gotowości po każdym nowym treningu (bez porównania z wcześniejszymi ocenami).

### Guardrails
- Dane jednego biegacza nie są widoczne dla innych.
- Wynik jest powtarzalny: te same dane dają tę samą ocenę.

## User Stories

### US-01: Biegacz sprawdza gotowość do biegu docelowego

- **Given** zalogowany biegacz, który wpisał bieg docelowy i dodał treningi
- **When** otwiera ocenę gotowości
- **Then** widzi punktowy wynik z krótkim uzasadnieniem: mocne strony i braki

#### Acceptance Criteria
- Na razie bez kryteriów akceptacji (decyzja użytkownika).

## Functional Requirements

### Konto
- FR-001: Biegacz może założyć konto (e-mail + hasło). Priority: must-have
  > Socrates: Counter-argument considered: "bez resetu hasła biegacz, który zapomni hasło, traci historię treningów." Resolution: FR-001 zostaje; reset hasła dodany jako FR-010 (nice-to-have).
- FR-002: Biegacz może się zalogować. Priority: must-have
  > Socrates: Counter-argument considered: "bez wylogowania na wspólnym komputerze inni zobaczą dane biegacza (narusza guardrail prywatności)." Resolution: FR-002 zostaje; wylogowanie dodane jako FR-011 (must-have).
- FR-010: Biegacz może zresetować zapomniane hasło. Priority: nice-to-have
  > Socrates: Dodany jako rozwiązanie kontrargumentu do FR-001.
- FR-011: Biegacz może się wylogować. Priority: must-have
  > Socrates: Dodany jako rozwiązanie kontrargumentu do FR-002.

### Treningi
- FR-003: Biegacz może dodać trening (m.in. dystans, czas, przewyższenie). Priority: must-have
  > Socrates: Counter-argument considered: "ręczne wpisywanie zniechęca — biegacz musi przepisać tygodnie treningów, zanim ocena ma sens." Resolution: zostaje bez zmian; ryzyko zaakceptowane.
- FR-004: Biegacz może przeglądać listę swoich treningów, z oznaczeniem treningów, które liczą się do oceny gotowości. Priority: must-have
  > Socrates: Counter-argument considered: "lista to pusty CRUD, jeśli nie pokazuje, które treningi liczą się do oceny." Resolution: FR rozszerzony o oznaczenie treningów wliczanych do oceny.
- FR-005: Biegacz może sortować swoje treningi. Priority: nice-to-have
  > Socrates: Counter-argument considered: "sortowanie nie zbliża biegacza do oceny gotowości." Resolution: zdegradowany do nice-to-have; w MVP najnowsze treningi domyślnie na górze.
- FR-006: Biegacz może edytować trening. Priority: must-have
  > Socrates: Counter-argument considered: "edycja starego treningu zmienia ocenę gotowości wstecz bez śladu." Resolution: zostaje bez zmian; ryzyko zaakceptowane.
- FR-007: Biegacz może usunąć trening. Priority: must-have
  > Socrates: Counter-argument considered: "usuwanie zmienia wcześniejsze oceny bez śladu." Resolution: zostaje bez zmian; ryzyko zaakceptowane.

### Bieg docelowy i gotowość
- FR-008: Biegacz może wpisać bieg docelowy (dystans, przewyższenie, data biegu). Priority: must-have
  > Socrates: Counter-argument considered: "bez daty biegu nie wiadomo, ile czasu zostało do startu." Resolution: FR rozszerzony o datę biegu.
- FR-009: Biegacz może zobaczyć punktową ocenę gotowości do biegu docelowego z krótkim uzasadnieniem (mocne strony, braki); poniżej minimum danych widzi komunikat zamiast wyniku. Priority: must-have
  > Socrates: Counter-argument considered: "przy zbyt małej liczbie treningów wynik jest losowy." Resolution: dodane minimum danych — poniżej niego komunikat zamiast wyniku; wartość minimum otwarta (Open Questions).

## Non-Functional Requirements

- Biegacz widzi ocenę gotowości w czasie poniżej 1 s od jej otwarcia.
- Aplikacja jest używalna na telefonie, w przeglądarce mobilnej.
- Dane biegacza można usunąć razem z kontem.

## Business Logic

Aplikacja ocenia gotowość biegacza do biegu docelowego na podstawie jego ostatnich treningów przed datą biegu, porównując wykonany dystans, przewyższenie i regularność treningów z dystansem i przewyższeniem biegu oraz uwzględniając czas pozostały do startu, a następnie przelicza te dane na wynik gotowości.

**Dane wejściowe:** treningi biegacza z ostatnich 8–12 tygodni przed datą biegu (dystans, przewyższenie, regularność) oraz parametry biegu docelowego (dystans, przewyższenie, data). Porównania:
- najdłuższy pojedynczy trening vs dystans biegu,
- tygodniowa objętość vs dystans biegu,
- przewyższenie na km w treningach vs profil biegu.

Czas pozostały do startu: oczekiwany poziom rośnie, im bliżej startu.

**Wynik:** 0–100 punktów + kategoria, z krótkim uzasadnieniem wskazującym mocne strony i braki. Biegacz widzi wynik w przepływie po wpisaniu biegu docelowego i treningów (FR-009). Poniżej minimum danych zamiast wyniku widzi komunikat.

## Access Control

- **Logowanie:** rejestracja i logowanie przez e-mail + hasło; wylogowanie (FR-011).
- **Model ról:** płaski. Każdy biegacz widzi, tworzy, edytuje i usuwa wyłącznie własne dane: treningi, bieg docelowy, ocenę gotowości.
- **Admin:** brak w MVP. W MVP biegacz sam wpisuje bieg docelowy, dodaje treningi i otrzymuje ocenę gotowości. Panel admina (zarządzanie użytkownikami i katalogiem biegów) przesunięty do v2.
- **Niezalogowany użytkownik:** zachowanie na chronionych stronach nie zostało jeszcze ustalone (patrz Open Questions).

## Non-Goals

- **Brak integracji z Garmin/Strava i importu treningów:** treningi są wpisywane wyłącznie ręcznie (decyzja z seed idea i rundy sokratejskiej przy FR-003).
- **Brak planu treningowego i porad:** aplikacja ocenia gotowość i wskazuje braki, ale nie układa treningów ani nie mówi, co robić.
- **Brak trenera, admina i katalogu biegów:** jeden biegacz, własne dane; panel admina i katalog biegów przesunięte do v2.
- **Brak prognozy czasu ukończenia i porady medycznej:** wynik to ocena gotowości, a nie przewidywany czas ukończenia ani ocena zdrowia czy ryzyka kontuzji.
- **Nice-to-have poza MVP:** sortowanie treningów (FR-005; w MVP najnowsze treningi domyślnie na górze) oraz reset hasła (FR-010).

## Open Questions

1. **Co widzi niezalogowany użytkownik, który wchodzi na chronioną stronę?** — Owner: user.
2. **Jakie jest minimum danych (liczba treningów / okres), poniżej którego biegacz widzi komunikat zamiast wyniku gotowości?** — Owner: user.
3. **Okno oceny: 8 czy 12 tygodni (czy coś pomiędzy)?** — Owner: user.
4. **Jak zdefiniowana jest regularność treningów?** — Owner: user.
5. **Jakie są wagi składowych oceny (najdłuższy trening, tygodniowa objętość, przewyższenie na km, regularność)?** — Owner: user.
6. **Jakie są kategorie wyniku (nazwy) i progi punktowe między nimi?** — Owner: user.
7. **Jak szybko rośnie oczekiwany poziom wraz ze zbliżaniem się startu?** — Owner: user.
8. **NFR „dane biegacza można usunąć razem z kontem” zakłada usuwanie konta, którego nie ma wśród FR-ów. Czy dodać FR na usunięcie konta (i z jakim priorytetem)?** — Owner: user.
