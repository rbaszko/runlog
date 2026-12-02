<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Testy izolacji danych i walidacji wejścia (faza 2 planu testów)

- **Plan**: context/changes/testing-access-and-input-bounds/plan.md
- **Scope**: Full plan (fazy 1–3 zakończone; faza 4 — krok CI w PR #36 w toku; faza 5 — cookbook niezacommitowany)
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-12-02
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 3 warnings, 5 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kryteria automatyczne uruchomione ponownie 2026-12-02: `npm test` 228/228, `npm run lint` exit 0, `npm run test:db` 42/42 (Files=2), `prettier --check` test-plan.md OK. Bezpieczeństwo uruchamiania: `--local` w `package.json` i CI, oba pliki SQL w `begin … rollback` — czyste. Wyrocznie unit i SQL przeliczone niezależnie przez recenzentów — wszystkie zgodne (m.in. 2026-11-25 + 1095 dni = 2029-11-24). Liczniki `plan(N)` zgodne z liczbą asercji (20 i 22).

## Findings

### F1 — Strażnik katalogu pomija tabele partycjonowane i widoki

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/tests/rls_isolation.test.sql (strażnik katalogu, filtr `relkind = 'r'`)
- **Detail**: Tabela partycjonowana (`relkind = 'p'`) w `public` nie byłaby sprawdzana pod kątem RLS i FK. Widok w `public` bez `security_invoker` omija RLS tabel bazowych — strażnik go nie widzi.
- **Fix**: `relkind in ('r', 'p')` w obu zapytaniach strażnika + asercja, że każdy widok w `public` ma `security_invoker=true` w `reloptions`.
- **Decision**: SKIPPED

### F2 — Krok 2.4 planu opisuje mutację, która nie jest wyciekiem

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/testing-access-and-input-bounds/plan.md (faza 2, Manual Verification; Progress 2.4)
- **Detail**: Plan każe sprawdzić „usuniętą politykę select”, ale bez polityki RLS odmawia wszystkiego — test słusznie przechodzi. Faktycznie zweryfikowano wycieki (`using (true)`, otwarte polityki, grant dla `anon`) — opisane w commicie 143d527 i §6.6. Progress 2.4 (tytuł bez zmian zgodnie z konwencją) mówi coś innego niż to, co sprawdzono.
- **Fix**: Dopisać w planie, w fazie 2, notę „Korekta weryfikacji 2.4” z faktycznie wykonanymi mutacjami (bez zmiany tytułów w Progress).
- **Decision**: FIXED — nota „Korekta weryfikacji 2.4” w fazie 2 planu (tytuły Progress bez zmian)

### F3 — target_races: brak kontroli „B widzi własny bieg” i niesprawdzony `with check` update

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/tests/rls_isolation.test.sql (asercje select/update `target_races`)
- **Detail**: B nie ma biegu, więc „B nie widzi biegu A” przeszłoby też przy polityce select zepsutej do `false` (pusta asercja dla tej tabeli). Grant update obejmuje `user_id`, więc B mógłby próbować przenieść własny bieg na `user_id = A` — `with check` polityki update nie jest ćwiczony.
- **Fix**: Dać B własny bieg; asercja „B widzi 1 własny bieg”; `throws_ok` dla `update target_races set user_id = A where user_id = B` → `42501`.
- **Decision**: FIXED — B ma własny bieg; asercje „B widzi własny bieg” i przeniesienie biegu na user_id A → 42501 (mutacja select using (false) → czerwone)

### F4 — Wywołanie delete_own_account() poza asercją

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: supabase/tests/rls_isolation.test.sql (sekcja kaskady)
- **Detail**: Gołe `select public.delete_own_account()` — przy błędzie przerywa cały plik zamiast zgłosić czytelną porażkę TAP.
- **Fix**: Owinąć w `lives_ok`.
- **Decision**: FIXED — lives_ok wokół delete_own_account()

### F5 — Strażnik nie wykrywa zbyt szerokiej polityki

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: supabase/tests/rls_isolation.test.sql (strażnik katalogu)
- **Detail**: Strażnik sprawdza tylko włączone RLS; nowa tabela z polityką `using (true)` przejdzie strażnika (dla istniejących tabel łapią to testy A/B).
- **Fix**: Asercja, że żadna polityka w `public` nie ma `qual`/`with_check` równego `true`.
- **Decision**: FIXED — strażnik: żadna polityka w public z using/with check = true (mutacja tmp_open_select → czerwone)

### F6 — Drobne luki pokrycia granic

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: src/lib/validation/workout.test.ts (`-5`), target-race.test.ts, check_constraints.test.sql
- **Detail**: `-5` sprawdzany tylko jako odrzucony (faktycznie `distanceNotNumber`) — świadomie, PRD nie definiuje kodu; brak przypadków: nazwa z samych spacji → brak nazwy, nazwa > 100 znaków dopiero przed trim; w SQL brak przyjętego dystansu biegu `0.01`.
- **Fix**: Dopisać brakujące przypadki; `-5` zostawić luźny (decyzja planu).
- **Decision**: FIXED — nazwa z samych spacji → null, 100 znaków otoczonych spacjami → przyjęte; SQL: dystans biegu 0,01 przyjęty; -5 pozostaje luźne (decyzja planu)

### F7 — §6.5 zawiera „TBD”, notatka o maskowaniu RLS w §6.3 zamiast §6.6

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/foundation/test-plan.md §6.5, §6.3
- **Detail**: Kryterium 5.2 mówi „§6.5 bez TBD”, ale bezpiecznik dla `smoke.mjs` i hooki należą do fazy 4 planu testów — TBD wskazuje właściwe miejsce. Notatka „filtr `user_id` maskuje RLS” trafiła do §6.3 (gdzie jest potrzebna autorowi nowej tabeli), nie do §6.6.
- **Fix**: Zaakceptować; odnotować w Progress 5.2.
- **Decision**: ACCEPTED — TBD w §6.5 wskazuje fazę 4 planu testów; notatka o maskowaniu RLS celowo w §6.3

### F8 — Zmiany test-plan.md §2/§3 spoza planu

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: context/foundation/test-plan.md §2 (Risk Response #1–#3), §3 (faza 2)
- **Detail**: Korekty §2 z research fazy 1 i statusy §3 to obsługa orkiestratora `/10x-test-plan`, nie zakres tego planu; trafiły do commita fazy 1. Status fazy 2 w §3 trzeba ustawić na `complete` przy zamknięciu.
- **Fix**: Brak zmian w kodzie; ustawić `complete` w epilogu.
- **Decision**: ACCEPTED — obsługa orkiestratora; status fazy 2 → complete w epilogu
