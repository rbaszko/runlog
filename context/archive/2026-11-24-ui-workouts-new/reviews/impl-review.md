<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Kontrakt design systemu dla /workouts/new

- **Plan**: context/changes/ui-workouts-new/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2, 3, 4, 5
- **Date**: 2026-11-24
- **Verdict**: NEEDS ATTENTION
- **Findings**: 0 critical, 4 warnings, 6 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | WARNING |
| Scope Discipline    | WARNING |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Kontrole automatyczne powtórzone 2026-11-24: 1.1, 2.1 (0 hexów), 2.2 (2 tokeny), 4.1 (0 `useFormStatus`), 5.4 (`## UI` l.62 przed BEGIN l.70) oraz `npm run build:gated` (lint, `lint:ui` z 9 czystymi plikami, `astro check` z 0 błędami, build) przeszły. Smoke (4.5) i 404 w preview (4.4) nie były powtarzane; przeszły wcześniej pod zabezpieczeniami opisanymi w `lessons.md`, a kod od tamtej pory się nie zmienił. Wszystkie wiersze Manual w Progress mają `[x]` i potwierdzenie człowieka w rozmowie.

## Findings

### F1 — Przycisk zostaje zablokowany po przerwanej wysyłce

- **Severity**: ⚠️ WARNING
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/components/hooks/useSubmitPending.ts:11-28
- **Detail**: `pending` wraca na `false` tylko przy `pageshow` z `persisted`. Jeśli biegacz przerwie wysyłkę (Esc, Stop) albo żądanie zostanie zerwane, strona zostaje z zablokowanym przyciskiem i spinnerem do ręcznego przeładowania. Dotyczy 4 formularzy.
- **Fix**: Po `markPending()` ustawić awaryjny reset (`setTimeout`, np. 15 s) i czyścić go przy odmontowaniu.
  - Strength: Zamyka jedyny scenariusz „zablokowany na zawsze” bez zmiany kontraktu hooka.
  - Tradeoff: Przy bardzo wolnym żądaniu (>15 s) przycisk odblokuje się przed odpowiedzią i drugi klik znowu jest możliwy.
  - Confidence: MED — scenariusz z analizy kodu, nieodtworzony w przeglądarce.
  - Blind spot: Nie zmierzono typowego czasu odpowiedzi POST na produkcji.
- **Decision**: FIXED (2026-11-24: awaryjny reset po 15 s w useSubmitPending)

### F2 — Skrypt `lint:ui` przepuszcza część literałów

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: scripts/check-ui-literals.mjs:22-26
- **Detail**: Sprawdzone uruchomieniem: regex nie łapie klas z segmentem strony/modyfikatora (`border-t-white`, czyli dokładnie literał dawnego spinnera, `border-x-red-500`, `ring-offset-white`), utility `decoration-`/`accent-`/`caret-`, wartości arbitralnych innych niż px/rem (`w-[50%]`, `text-[color:red]`) ani `color-mix(`/`lab(`. Fałszywe trafienie: kotwice typu `href="#add"`.
- **Fix**: Rozszerzyć regex o opcjonalny segment `-(t|r|b|l|x|y|s|e|offset)`, dodać `decoration|accent|caret`, wartości arbitralne `-\[[^\]]+\]`, `color-mix\(|lab\(`, a hex dopasowywać tylko poza `href="#`.
- **Decision**: FIXED (2026-11-24: regex rozszerzony; 17 literałów łapanych, 10 klas tokenów i kotwic przepuszczanych — sprawdzone testem)

### F3 — Adaptacje udokumentowane tylko w commitach, nie w planie

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Plan Adherence
- **Location**: context/changes/ui-workouts-new/plan.md
- **Detail**: Cztery odstępstwa od planu są opisane tylko w wiadomościach commitów lub w `CLAUDE.md`: (1) importy `cn` z `@/lib/utils` i `@radix-ui/react-label` zamiast wyniku CLI shadcn, (2) stany kitchen sink w `src/components/dev/KitchenSink.tsx`, (3) zrzuty `dev-ui-focus-field.png` i `dev-ui-focus-link.png` zamiast jednego `dev-ui-focus.png`, (4) `node:path` w skrypcie obok `node:fs`. Po archiwizacji plan będzie źródłem prawdy bez tych informacji.
- **Fix**: Dopisać na końcu `plan.md` (przed `## Progress`) sekcję „Adaptacje w trakcie implementacji” z tymi czterema punktami.
- **Decision**: FIXED (2026-11-24: sekcja „Adaptacje w trakcie implementacji” w plan.md, 6 punktów)

### F4 — Pliki kursu w commicie fazy 1

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Scope Discipline
- **Location**: commit d8ccd91 (.claude/skills/{10x-frame,10x-new-research,10x-research,10x-ui}/**, .claude/.10x-cli-manifest.json)
- **Detail**: Ok. 1,7 tys. linii skilli z `10x get m2l5` weszło do commita zmiany UI (decyzja „Dodaj wszystko” przy commicie fazy 1). Treść jest nieszkodliwa, ale miesza narzędzia kursu z diffem UI w PR.
- **Fix**: Zostawić historię bez przepisywania i opisać to w treści PR (osobna sekcja „Narzędzia kursu”).
- **Decision**: FIXED differently (2026-11-24: historia gałęzi odbudowana od main — skille w osobnym commicie aeecb02, p1 bez `.claude` jako 62e3135; drzewo identyczne z poprzednim HEAD; SHA w plan.md przemapowane; kopia starej historii: gałąź backup/ui-workouts-new-pre-split)

### F5 — Błędy walidacji klienta nie są ogłaszane

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/ServerError.tsx:11, src/components/hooks/useWorkoutForm.ts:23-36
- **Detail**: `role="alert"` na treści renderowanej przez serwer przy ładowaniu strony większość czytników pomija. Błędy walidacji po kliknięciu „Zapisz” nie przenoszą fokusu ani nie są w live region, więc użytkownik czytnika nie wie, że wysyłka się nie udała. Test 4.9 przeszedł na odczycie pola, nie na ogłoszeniu.
- **Fix**: Przy nieudanej walidacji przenieść fokus na pierwsze pole z `aria-invalid` (wszystkie 4 formularze).
- **Decision**: FIXED (2026-11-24: `focusFirstInvalidField` w `src/lib/form.ts` użyty w 4 formularzach; sprawdzone w Chrome: pusty submit → fokus na `distanceKm` z `aria-describedby="distanceKm-error"`)

### F6 — Podpowiedź pola niepowiązana z polem

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/auth/FormField.tsx:62,73
- **Detail**: `aria-describedby` wskazuje tylko błąd. `hint` (podpowiedź długości hasła w `SignUpForm`) nie jest powiązany z polem.
- **Fix**: Nadać podpowiedzi `id={`${id}-hint`}` i wskazywać ją w `aria-describedby`, gdy nie ma błędu.
- **Decision**: FIXED (2026-11-24: podpowiedź w `<div id="${id}-hint">`, `aria-describedby` wskazuje ją, gdy nie ma błędu)

### F7 — `lang="pl"` na stronach wciąż po angielsku

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/layouts/Layout.astro:14
- **Detail**: `lang="pl"` obejmuje też strony auth, które mają angielskie treści („Sign in”, „Signing in...”), czytane teraz z polską wymową. Tłumaczenie auth jest w „What We're NOT Doing”.
- **Fix**: Dopisać do odłożonych pozycji w `research.md` (tłumaczenie auth jako osobna zmiana).
- **Decision**: FIXED (2026-11-24: tłumaczenie auth dopisane jako deferred w research.md, „Status zarzutów po implementacji”)

### F8 — Dwa style fokusu i niezmierzony kontrast ringu

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/styles/global.css:131-135, src/components/ui/button.tsx:8
- **Detail**: Linki i zwykłe przyciski dostają obrys 2 px `--ring`. `Button` i `Input` mają `outline-none` i ring 3 px `ring-ring/50`. Ring 50% fioletu na fioletowym przycisku może być słabo widoczny; nie mierzono.
- **Fix**: Dopisać do istniejącego otwartego punktu o kontraście w `research.md` (Open Questions).
- **Decision**: FIXED differently (2026-11-24: `Button` — `ring-2 ring-ring ring-offset-2 ring-offset-background`, `Input` — `ring-2 ring-ring` zamiast `ring-ring/50 ring-[3px]`; zrzut `dev-ui-focus-button.png`. Kontrast WCAG nadal niezmierzony — punkt w Open Questions research.md)

### F9 — Neutralne tokeny `.dark` dla przyszłych komponentów

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Architecture
- **Location**: src/styles/global.css:43-70
- **Detail**: `--popover`, `--secondary`, `--muted`, `--accent` i `--sidebar-*` w `.dark` zostały szare ze startera. Komponenty shadcn dodane później (dropdown, przycisk secondary) będą wyglądały obco na granatowym tle.
- **Fix**: Bez zmian teraz. Dopisać do `tokens.md` notę, że te role czekają na pierwszy komponent, który ich użyje.
- **Decision**: FIXED (2026-11-24: notatka „Role jeszcze niedopasowane” w tokens.md)

### F10 — Skrypt `lint:ui` zależy od katalogu roboczego

- **Severity**: 💡 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: scripts/check-ui-literals.mjs:31-36
- **Detail**: Sprawdzone uruchomieniem: ścieżki z `GUARDED_FILES` są liczone od `process.cwd()`. Uruchomiony z `src/` albo po zmianie nazwy pilnowanego pliku kończy się stack trace `ENOENT` (kod wyjścia 1). Ścieżki absolutne z lint-staged działają poprawnie.
- **Fix**: Liczyć ścieżki od katalogu repo (`import.meta.dirname` + `..`) i zgłaszać brakujący pilnowany plik czytelnym komunikatem.
- **Decision**: FIXED (2026-11-24: ścieżki od katalogu repo przez `import.meta.dirname`, czytelny błąd dla brakującego pilnowanego pliku; sprawdzone z katalogu repo, z `src/`, z argumentami względnymi i absolutnymi oraz po zmianie nazwy pliku)
