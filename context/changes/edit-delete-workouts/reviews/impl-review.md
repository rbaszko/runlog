<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Edycja i usuwanie treningów (S-04)

- **Plan**: context/changes/edit-delete-workouts/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3
- **Date**: 2026-11-25
- **Verdict**: APPROVED
- **Findings**: 0 critical, 1 warning, 4 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | WARNING |
| Safety & Quality    | PASS    |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | WARNING |

Evidence (automated, HEAD 02fe26e): `npm test` 123/123, `npm run lint:ui` 28 files clean, `npm run build:gated` exit 0; full local smoke 50/50 on the same code (run during phase 3, no code changes since). Manual items 1.5, 2.3, 2.4, 3.6–3.8 confirmed by the human in-session.

Security checked without findings: column-limited update grant (no `id`/`user_id`/`created_at`), `using` + `with check` on update, no grant for `anon`; routes `prerender = false`, `POST`, `locals.user`, `z.uuid()`; Astro `checkOrigin` default on (CSRF); `?notice=`/`?error=` only via allowlists (`Object.hasOwn`, prototype keys tested); 0 rows → `notFound` without revealing existence.

Pre-merge reminder (from plan, not a finding): `npx supabase db push` of `20261125120000_workouts_update_delete.sql` to production, with human approval, before merge.

## Findings

### F1 — Progress 3.2 mówi o 26 pilnowanych plikach, faktycznie jest 28

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Success Criteria
- **Location**: context/changes/edit-delete-workouts/plan.md:197, :278
- **Detail**: Kryterium „`npm run lint:ui` zgłasza 26 pilnowanych plików” jest odhaczone, a skrypt zgłasza 28 — dwa dodatkowe pliki to wyekstrahowane `WorkoutActions.astro` i `WorkoutNotice.astro` (oba też pilnowane). Kontrola jest zielona, ale tekst kryterium nie zgadza się z rzeczywistością.
- **Fix**: Dopisz pod Progress notę-addendum („3.2: 28 = 26 + WorkoutActions.astro + WorkoutNotice.astro”), bez zmiany tytułu kroku.
- **Decision**: FIXED (addendum pod Progress w plan.md)

### F2 — Nieplanowane wydzielenia i drobne dodatki nieopisane w planie

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: src/components/workouts/WorkoutActions.astro, src/components/workouts/WorkoutNotice.astro, src/components/hooks/useConfirmStep.ts, src/components/workouts/DeleteWorkoutButton.tsx (`initialConfirming`), src/pages/workouts/index.astro:19-21, src/components/workouts/WorkoutForm.tsx:20
- **Detail**: Łagodne dodatki zgłoszone w trakcie implementacji: dwa komponenty i hook (reużycie lista ↔ `/dev/ui`, reguła hooków z CLAUDE.md), prop `initialConfirming` tylko dla `/dev/ui`, `/workouts` renderuje wszystkie klucze `?error=` (z białej listy), `WorkoutForm` wybiera etykietę przez `editing` zamiast planowanych propsów `submitLabel`/`pendingText`, dodatkowe kroki smoke. Plan ich nie opisuje.
- **Fix**: Dopisz te odstępstwa jako addendum w planie (jedna sekcja „Odstępstwa od planu”).
- **Decision**: FIXED (addendum F2 na końcu plan.md)

### F3 — Pytanie „Usunąć ten trening?” nie jest powiązane z przyciskiem potwierdzenia

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/workouts/DeleteWorkoutButton.tsx:46-56
- **Detail**: Po przejściu fokusu na potwierdzenie czytnik ekranu czyta tylko `aria-label` („Usuń trening z … na stałe”), bez pytania ze `<span>`. Etykieta jest samowyjaśniająca, więc to nie błąd. Brak też zamykania potwierdzenia klawiszem Escape.
- **Fix**: Nadaj `<span>` id (`useId`) i podepnij go `aria-describedby` na przycisku potwierdzenia; Escape w formularzu woła `cancel`.
- **Decision**: FIXED (aria-describedby + Escape; sprawdzone w headless Chrome na /dev/ui: opis „Usunąć ten trening?”, Escape → fokus na „Usuń”)

### F4 — Zablokowany przycisk potwierdzenia gubi fokus w trakcie POST

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/workouts/DeleteWorkoutButton.tsx:51-56
- **Detail**: `disabled={pending}` na przycisku z fokusem przenosi fokus na `<body>` na czas wysyłki; strona zaraz nawiguje, więc skutek jest pomijalny. Ten sam wzorzec ma `SubmitButton`.
- **Fix**: Zostaw — spójne z `SubmitButton`; zmiana miałaby sens tylko globalnie.
- **Decision**: SKIPPED

### F5 — `role="status"` na komunikacie renderowanym przez serwer nie musi zostać ogłoszony

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/workouts/WorkoutNotice.astro:13
- **Detail**: Region `status` obecny w DOM od załadowania strony większość czytników pomija. Komunikat jest widoczny i na górze listy, więc szkoda niewielka.
- **Fix**: Zostaw — zgodne z planem („rola success i `role="status"`”).
- **Decision**: SKIPPED
