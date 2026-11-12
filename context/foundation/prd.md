---
project: "RunLog"
version: 1
status: draft
created: 2026-11-12
context_type: greenfield
product_type: web-app
target_scale:
  users: medium
  qps: low
  data_volume: small
timeline_budget:
  mvp_weeks: 3
  hard_deadline: 2027-01-10
  after_hours_only: true
---

# RunLog — PRD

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
- Dla przykładu referencyjnego z `## Business Logic` (bieg 100 km z przewyższeniem 4000 m, ocena 7 tygodni przed startem, najdłuższy trening 30 km, średnia z 4 najmocniejszych tygodni 45 km/tydz., 20 m/km przewyższenia, 8 z 12 tygodni z co najmniej 3 treningami) biegacz widzi wynik 85 i kategorię „Gotowy”.
- Wynik jest liczbą całkowitą od 0 do 100, a kategoria odpowiada progom: 0–49 „Niegotowy”, 50–79 „W trakcie przygotowań”, 80–100 „Gotowy”.
- Te same treningi i ten sam bieg, ocenione w tym samym dniu, zawsze dają ten sam wynik.
- Jeśli biegacz ma treningi z mniej niż 4 tygodni, zamiast wyniku widzi komunikat o zbyt małej ilości danych.
- Treningi starsze niż 12 tygodni nie wpływają na wynik.
- Dla biegu płaskiego (przewyższenie ≈ 0) składowa przewyższenia daje pełne 25 pkt.
- Treningi innych biegaczy nie wpływają na wynik i nie są widoczne.
- Po dodaniu nowego treningu biegacz widzi zaktualizowaną ocenę.
- Ocena pojawia się w czasie poniżej 1 s od jej otwarcia.
- Uzasadnienie wymienia jako mocne strony składowe, które osiągają co najmniej 100% progu, a jako braki składowe poniżej 100% progu. W przykładzie referencyjnym wszystkie cztery składowe są brakami.
- Biegacz, który ma treningi, ale nie wpisał biegu docelowego, zamiast wyniku widzi komunikat zachęcający do wpisania biegu.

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
- FR-012: Biegacz może usunąć swoje konto wraz ze wszystkimi swoimi danymi. Priority: must-have
  > Dodany 2026-11-12, aby NFR „dane biegacza można usunąć razem z kontem” miał odpowiadające mu wymaganie funkcjonalne.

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

**Dane wejściowe:** treningi biegacza z ostatnich 12 tygodni przed dniem oceny (dystans, przewyższenie, regularność) oraz parametry biegu docelowego (dystans, przewyższenie, data). Porównania:
- najdłuższy pojedynczy trening vs dystans biegu,
- tygodniowa objętość vs dystans biegu,
- przewyższenie na km w treningach vs profil biegu.

Czas pozostały do startu: oczekiwany poziom rośnie, im bliżej startu.

**Wynik:** 0–100 punktów + kategoria, z krótkim uzasadnieniem wskazującym mocne strony i braki. Biegacz widzi wynik w przepływie po wpisaniu biegu docelowego i treningów (FR-009). Poniżej minimum danych zamiast wyniku widzi komunikat.

### Parametry reguły (ustalone 2026-11-12)

- **Okno oceny:** treningi z ostatnich 12 tygodni.
- **Minimum danych:** co najmniej 4 tygodnie z treningami; poniżej tego progu biegacz widzi komunikat zamiast wyniku.
- **Składowe i wagi** (każda składowa daje 0–100% swojej wagi; poniżej progu 100% — proporcjonalnie mniej):

| Składowa | Waga | 100% gdy |
|---|---|---|
| Najdłuższy pojedynczy trening | 30 pkt | ≥ 50% dystansu biegu |
| Tygodniowa objętość | 30 pkt | średnia z 4 najmocniejszych tygodni okna ≥ 70% dystansu biegu |
| Przewyższenie na km | 25 pkt | D+/km treningów w oknie ≥ 75% D+/km biegu; dla biegu płaskiego (przewyższenie ≈ 0) składowa = 100% |
| Regularność | 15 pkt | ≥ 75% tygodni okna ma co najmniej 3 treningi |

- **Oczekiwany poziom a czas do startu:** 50% przy 12 lub więcej tygodniach do startu, rośnie liniowo do 100% na 2 tygodnie przed startem; w ostatnich 2 tygodniach (tapering) już nie rośnie. Oczekiwany poziom skaluje progi trzech pierwszych składowych (najdłuższy trening, objętość, przewyższenie). Próg regularności nie jest skalowany.
- **Zaokrąglenie:** wynik zaokrąglany do pełnych punktów.
- **Kategorie:** 0–49 „Niegotowy”, 50–79 „W trakcie przygotowań”, 80–100 „Gotowy”.
- **Uzasadnienie:** mocne strony to składowe, które osiągają co najmniej 100% (skalowanego) progu; braki to składowe poniżej 100% progu.
- **Brak biegu docelowego:** zamiast wyniku biegacz widzi komunikat zachęcający do wpisania biegu.

**Przykład referencyjny** (zaakceptowany jako wiarygodny): bieg 100 km, przewyższenie 4000 m (40 m/km), ocena 7 tygodni przed startem → oczekiwany poziom 75%.

| Składowa | Próg (× 75%) | Biegacz | Wynik |
|---|---|---|---|
| Najdłuższy trening | 37,5 km | 30 km | 80% → 24,0 / 30 |
| Objętość | 52,5 km/tydz. | 45 km/tydz. | 86% → 25,7 / 30 |
| Przewyższenie | 22,5 m/km | 20 m/km | 89% → 22,2 / 25 |
| Regularność | 75% (bez skalowania) | 8 z 12 tygodni = 67% | 89% → 13,3 / 15 |
| **Razem** | | | **85 → „Gotowy”** |

## Access Control

- **Logowanie:** rejestracja i logowanie przez e-mail + hasło; wylogowanie (FR-011).
- **Model ról:** płaski. Każdy biegacz widzi, tworzy, edytuje i usuwa wyłącznie własne dane: treningi, bieg docelowy, ocenę gotowości.
- **Admin:** brak w MVP. W MVP biegacz sam wpisuje bieg docelowy, dodaje treningi i otrzymuje ocenę gotowości. Panel admina (zarządzanie użytkownikami i katalogiem biegów) przesunięty do v2.
- **Niezalogowany użytkownik:** próba wejścia na chronioną stronę (np. listę treningów lub ocenę) przenosi do logowania; po zalogowaniu biegacz wraca na stronę, na którą chciał wejść.
- **Usunięcie konta:** biegacz może usunąć swoje konto wraz ze wszystkimi swoimi danymi (FR-012).

## Non-Goals

- **Brak integracji z zewnętrznymi serwisami i urządzeniami treningowymi oraz importu treningów:** treningi są wpisywane wyłącznie ręcznie.
- **Brak planu treningowego i porad:** aplikacja ocenia gotowość i wskazuje braki, ale nie układa treningów ani nie mówi, co robić.
- **Brak trenera, admina i katalogu biegów:** jeden biegacz, własne dane; panel admina i katalog biegów przesunięte do v2.
- **Brak prognozy czasu ukończenia i porady medycznej:** wynik to ocena gotowości, a nie przewidywany czas ukończenia ani ocena zdrowia czy ryzyka kontuzji.
- **Nice-to-have poza MVP:** sortowanie treningów (FR-005; w MVP najnowsze treningi domyślnie na górze) oraz reset hasła (FR-010).

## Open Questions

Brak otwartych pytań.

Rozstrzygnięte 2026-11-12: zachowanie dla niezalogowanego użytkownika (patrz `## Access Control`); usunięcie konta jako FR-012 (must-have); `target_scale.qps: low`, `target_scale.data_volume: small`; minimum danych, okno oceny, definicja regularności, wagi składowych, kategorie i progi, tempo wzrostu oczekiwanego poziomu, reguła uzasadnienia i zachowanie bez biegu docelowego (patrz `## Business Logic` → Parametry reguły); kryteria akceptacji US-01 (patrz `## User Stories`).
