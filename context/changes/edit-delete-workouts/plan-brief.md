# Edycja i usuwanie treningów (S-04): plan brief

> Full plan: `context/changes/edit-delete-workouts/plan.md`

## What & Why

Pomyłka przy wpisaniu treningu zostaje dziś na zawsze i przekłamuje ocenę gotowości. S-04 pozwala poprawić lub usunąć własny trening, a ocena na `/target-race` od razu uwzględnia zmianę.

## Starting Point

Treningi można tylko dodawać i oglądać: baza ma grant i RLS wyłącznie dla select/insert (update/delete świadomie odłożone do S-04), serwis ma `listWorkouts`/`createWorkout`, `WorkoutForm` wysyła na sztywno do `/api/workouts`, a `WorkoutListItem` ma pusty slot `actions`. Wzorce edycji (`/target-race/edit`), kodów `?error=` i chronionych tras (S-05) są gotowe.

## Desired End State

Przy każdym treningu na `/workouts` są „Edytuj” (strona `/workouts/[id]/edit` z wypełnionym formularzem) i „Usuń” (potwierdzenie w miejscu). Po akcji lista pokazuje „Trening zapisany.” / „Trening usunięty.”. Cudzy trening: 404 / `notFound` — RLS na to nie pozwala.

## Key Decisions Made

| Decision                | Choice                                                   | Why (1 sentence)                                         | Source |
| ----------------------- | -------------------------------------------------------- | -------------------------------------------------------- | ------ |
| Miejsce edycji          | Strona `/workouts/[id]/edit`                             | Ten sam formularz i wzorzec co `/target-race/edit`       | Plan   |
| Potwierdzenie usunięcia | Dwa kroki w miejscu (wyspa React)                        | Bez nowej zależności, na tokenach, dostępne z klawiatury | Plan   |
| Komunikat po akcji      | `?notice=updated\|deleted` z białej listy                | Biegacz widzi skutek; ten sam wzorzec co `?error=`       | Plan   |
| Reguły daty             | Te same co przy dodawaniu                                | Jedna walidacja, te same kody                            | Plan   |
| Uprawnienia             | Grant update tylko 4 pól + delete, polityki per operacja | Twarda reguła RLS z `CLAUDE.md`                          | Plan   |
| Cudzy trening           | 404 / `?error=notFound`                                  | Nie zdradza, czy trening istnieje                        | Plan   |

## Scope

**In scope:**

- Migracja (grant + 2 polityki), `getWorkout`/`updateWorkout`/`deleteWorkout`
- Trasy `POST /api/workouts/[id]` i `/[id]/delete`
- `WorkoutForm` w trybie edycji, strona edycji, link „Edytuj”
- `DeleteWorkoutButton`, `?notice=`, `/dev/ui`, `GUARDED_FILES`, `CLAUDE.md`, zrzuty, smoke (w tym izolacja)

**Out of scope:**

- Undo/kosz, edycja wielu naraz, dialog shadcn, zmiany reguły oceny, S-06

## Architecture / Approach

Natywne formularze POST → trasy API (zod, kody) → serwis Supabase pod RLS. Serwis rozpoznaje „0 wierszy” (cudzy/nieistniejący trening) i zwraca `null`/`false`; trasa zamienia to na `notFound`. Ocena gotowości nie wymaga zmian — liczy się przy każdym wejściu na `/target-race`.

## Phases at a Glance

| Phase                    | What it delivers                                       | Key risk                                                     |
| ------------------------ | ------------------------------------------------------ | ------------------------------------------------------------ |
| 1. Baza i serwis         | Migracja RLS, serwis, trasy, smoke izolacji            | RLS update/delete cudzego wiersza zwraca 0 wierszy, nie błąd |
| 2. Edycja                | Formularz w trybie edycji, strona edycji, link         | Odwrotne formatowanie wartości (dystans, czas)               |
| 3. Usuwanie i komunikaty | Potwierdzenie w miejscu, `?notice=`, strażnicy, zrzuty | Fokus i klawiatura w dwóch krokach                           |

**Prerequisites:** lokalny Supabase; migracja na produkcję (`npx supabase db push`, za Twoją zgodą) **przed merge**.
**Estimated effort:** 1 sesja, 3 fazy.

## Open Risks & Assumptions

- Bez JS przycisk „Usuń” nic nie robi (świadomie — brak przypadkowego usunięcia).
- Usunięcie jest nieodwracalne (brak kosza).

## Success Criteria (Summary)

- Biegacz poprawia lub usuwa trening w kilku kliknięciach i widzi potwierdzenie.
- Ocena gotowości od razu uwzględnia zmianę.
- Drugi biegacz nie może zobaczyć, zmienić ani usunąć cudzego treningu.
