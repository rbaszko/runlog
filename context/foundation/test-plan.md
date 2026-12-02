# Test Plan

> Phased test rollout for this project. Strategy is frozen at the top
> (§1–§5); cookbook patterns at the bottom (§6) fill in as phases ship.
> Read before writing any new test.
>
> Refresh: re-run `/10x-test-plan --refresh` when stale (see §8).
>
> Last updated: 2026-12-02

## 1. Strategy

Tests follow three non-negotiable principles for this project:

1. **Cost × signal.** The cheapest test that gives a real signal for the
   risk wins. Do not promote to e2e because e2e "feels safer." Do not put a
   vision model on top of a deterministic visual diff that already catches
   the regression.
2. **User concerns are first-class evidence.** Risks anchored in "the
   team is worried about X, and the failure would surface somewhere in
   <area>" carry the same weight as PRD lines or hot-spot data.
3. **Risks are scenarios, not code locations.** This plan documents _what
   could fail_ and _why we believe it's likely_ — drawn from documents,
   interview, and codebase _signal_ (churn, structure, test base). It does
   NOT claim to know which line owns the failure. That knowledge is
   produced by `/10x-research` during each rollout phase. If the plan and
   research disagree about where the failure lives, research is the
   ground truth.

Hot-spot scope used for likelihood weighting: `src/`, `scripts/`, `supabase/migrations/` (55 commits in the 30 days before 2026-12-02).

Oczekiwane wartości w testach pochodzą z PRD (tabele reguły, przykład referencyjny) albo z ręcznie wyliczonych przykładów — nigdy z kodu, który test sprawdza. Testy zapisujące dane działają wyłącznie na lokalnym Supabase.

## 2. Risk Map

Najważniejsze scenariusze awarii, uszeregowane według ryzyka = wpływ × prawdopodobieństwo. Kolumna Source cytuje dowód, który wyniósł ryzyko na listę — nigdy plik jako „miejsce awarii” (patrz §1, zasada 3).

| #   | Risk (failure scenario)                                                                                                                                                                                                  | Impact | Likelihood | Source (evidence — not anchor)                                                                                                                                    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------ | ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Ocena gotowości pokazuje zły wynik, bo strona podaje regule niewłaściwe dane: złe okno 12 tygodni, złe „dziś” (strefa czasowa), niepełny zestaw treningów (np. przez stronicowanie) albo treningi nie tego biegacza      | High   | High       | interview Q1, Q4; PRD US-01 (powtarzalność, okno 12 tyg., aktualizacja po dodaniu treningu); hot-spot dir `src/lib` (36 commits/30d)                              |
| 2   | Lista treningów oznacza jako „liczone do oceny” inny zestaw niż ten, którego używa ocena, albo stronicowanie gubi lub dubluje treningi                                                                                   | Medium | High       | interview Q3; PRD FR-004; archive `2026-11-25-workouts-pagination`; hot-spot dirs `src/components/workouts` (17), `src/pages/workouts` (12)                       |
| 3   | Reguła daje zły wynik lub kategorię na granicach: dokładnie 4 tygodnie danych, trening tuż przed/za granicą 12 tygodni, bieg płaski, tapering < 2 tyg., bieg, którego data minęła, progi 49/50 i 79/80                   | High   | Medium     | PRD Business Logic → Parametry reguły; roadmap Open Roadmap Questions #1 (minięta data biegu); interview Q1                                                       |
| 4   | Zmiana formularzy logowania lub rejestracji psuje logowanie w przeglądarce, a obecny smoke tego nie wykrywa, bo wysyła żądania bezpośrednio do API, z pominięciem formularza                                             | High   | Medium     | hot-spot dirs `src/components/auth` (29 commits/30d), `src/pages/auth` (14); lessons.md: każdy push na `main` to deploy                                           |
| 5   | Test zapisujący dane trafia w produkcyjny Supabase: śmieciowe konta i zużyty limit SMTP                                                                                                                                  | High   | Medium     | interview Q2 (już się zdarzyło); lessons.md „Never run the full smoke test against production”, „Local full smoke…”                                               |
| 6   | (nadużycie) Biegacz czyta, zmienia lub usuwa cudze dane po id, albo nowa tabela biegacza powstaje bez RLS lub bez kaskadowego usunięcia razem z kontem                                                                   | High   | Medium     | PRD Guardrails, Access Control, FR-012; CLAUDE.md (RLS per operacja, `on delete cascade`); archive `2026-11-25-edit-delete-workouts`, `2026-11-25-delete-account` |
| 7   | (nadużycie) Serwer przyjmuje nieprawidłowe dane treningu lub biegu (ujemne, absurdalne, z przyszłości), które fałszują ocenę, albo parametry `?error=`, `?notice=`, `next` przemycają dowolny tekst lub zewnętrzny adres | Medium | Medium     | CLAUDE.md (kody z listy dozwolonych, powrót po logowaniu tylko przez jedną funkcję); hot-spot dirs `src/pages/api` (23), `src/lib/validation` (18)                |

High-impact × low-likelihood (np. awaria Supabase lub Cloudflare) należy do monitoringu, nie do testów — poza tą mapą. Merge z czerwonym CI zamyka ruleset na `main` (wymagane `ci` i `smoke`), więc nie jest tu osobnym ryzykiem.

### Risk Response Guidance

| Risk | What would prove protection                                                                                                                                                                                                                                                                                  | Must challenge                                                                                                               | Context `/10x-research` must ground                                                       | Likely cheapest layer                                                                                                          | Anti-pattern to avoid                                                                                                        |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------- |
| #1   | Dla danych zapisanych przez aplikację strona oceny pokazuje wynik z przykładu referencyjnego PRD (85, „Gotowy”), a trening sprzed okna i dane innego biegacza go nie zmieniają (research fazy 1: „trening z jutra” jest nieosiągalny przez aplikację — serwer odrzuca przyszłe daty — i pokryty jednostkowo) | „reguła ma testy jednostkowe, więc wynik na stronie jest dobry”                                                              | skąd strona bierze treningi i „dziś”, jak mapuje wiersze bazy na wejście reguły           | scenariusz HTTP na zbudowanej aplikacji z lokalnym Supabase (zweryfikowane w fazie 1; Vitest z klientem Supabase niepotrzebny) | oczekiwany wynik liczony tą samą funkcją co w produkcji (problem wyroczni); daty bez arytmetyki kalendarzowej (zmiana czasu) |
| #2   | Treningi oznaczone jako liczone to dokładnie te, które wchodzą do oceny; wszystkie strony listy razem dają komplet treningów bez duplikatów                                                                                                                                                                  | „lista i ocena dzielą jedną definicję okna” — research fazy 1 potwierdził, że dziś tak jest; test ma to utrwalić, nie obalić | kolejność przy równych datach; link edycji na stronach 2+ niesie numer strony             | ten sam scenariusz HTTP co #1                                                                                                  | sprawdzanie tylko pierwszej strony; kruche założenie kolejności                                                              |
| #3   | Każda granica z PRD daje wynik i kategorię zgodne z wartościami wyliczonymi ręcznie z PRD i decyzji F1 (punkty składowych zaokrąglane do 0,01 przed sumą)                                                                                                                                                    | „przykład referencyjny 85 wystarcza”; „zaokrąglenie tylko końcowe” z archiwum readiness-score jest nieaktualne               | które granice są już pokryte (research fazy 1: większość była pokryta przed fazą)         | unit                                                                                                                           | przepisanie wzoru z implementacji do testu                                                                                   |
| #4   | Biegacz wypełnia formularz w przeglądarce, loguje się i trafia na listę treningów; złe hasło pokazuje komunikat z listy dozwolonych                                                                                                                                                                          | „smoke przechodzi, więc logowanie działa”                                                                                    | nazwy pól formularza vs oczekiwania trasy, stan ładowania, przekierowania i powrót `next` | e2e (jeden scenariusz)                                                                                                         | e2e dla przypadków, które łapie integracja                                                                                   |
| #5   | Uruchomienie testu zapisującego z adresem produkcji kończy się odmową, zanim zostanie wysłane jakiekolwiek żądanie                                                                                                                                                                                           | „ludzie pamiętają o trybie readonly”                                                                                         | jak smoke i przyszłe e2e wybierają cel; co trafia do builda z `.dev.vars`                 | bezpiecznik w skrypcie + hook                                                                                                  | bezpiecznik z domyślną wartością, która go wyłącza                                                                           |
| #6   | Dla każdej tabeli biegacza inny biegacz dostaje 0 wierszy przy odczycie, zmianie i usunięciu; usunięcie konta czyści wszystkie tabele biegacza                                                                                                                                                               | „smoke sprawdza treningi, więc pozostałe tabele też są chronione”                                                            | lista tabel z `user_id`, polityki per operacja i rola, kaskady                            | integracja SQL/RLS z lokalnym Supabase                                                                                         | testowanie tylko przez UI, z pominięciem samej bazy                                                                          |
| #7   | Trasy odrzucają wartości spoza zakresu kodem z listy dozwolonych; `?error=`, `?notice=`, `next` nigdy nie odbijają tekstu ani zewnętrznego adresu                                                                                                                                                            | „walidacja formularza w przeglądarce wystarcza”                                                                              | schematy walidacji vs ograniczenia w bazie; wszystkie miejsca czytające te parametry      | unit (schematy) + integracja (trasy)                                                                                           | tylko szczęśliwa ścieżka                                                                                                     |

## 3. Phased Rollout

Każdy wiersz to osobna faza, która otwiera własny folder zmiany przez `/10x-new`. Status przechodzi od lewej do prawej przez wartości poniżej; orkiestrator aktualizuje go, gdy artefakty pojawiają się na dysku.

| #   | Phase name                       | Goal (one line)                                                                                                        | Risks covered     | Test types                            | Status   | Change folder                   |
| --- | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------- | ----------------- | ------------------------------------- | -------- | ------------------------------- |
| 1   | Ocena: od danych do wyniku       | Udowodnić, że dla danych w bazie biegacz widzi wynik zgodny z PRD, a lista oznacza te same treningi, które liczy ocena | #1, #2, #3        | unit + integration (lokalny Supabase) | complete | testing-readiness-data-to-score |
| 2   | Granice dostępu i wejścia        | Udowodnić izolację danych dla każdej tabeli biegacza i odrzucanie złych danych po stronie serwera                      | #6, #7            | integration (RLS, trasy) + unit       | complete | testing-access-and-input-bounds |
| 3   | Krytyczne ścieżki w przeglądarce | Jeden–dwa scenariusze e2e: logowanie przez formularz, dodanie treningu i zmiana oceny                                  | #4, #1            | e2e                                   | complete | testing-browser-critical-paths  |
| 4   | Bezpieczniki i bramki            | Testy zapisujące nie mogą trafić w produkcję; nowe testy wchodzą do `build:gated` i CI                                 | #5, cross-cutting | guard + hook + CI gates               | planned  | testing-guards-and-gates        |

## 4. Stack

| Layer         | Tool                                 | Version | Notes                                                                           |
| ------------- | ------------------------------------ | ------- | ------------------------------------------------------------------------------- |
| unit          | Vitest                               | ^5.1.1  | 9 plików `*.test.ts`, wszystkie w `src/lib/`; czyste moduły bez Supabase        |
| integration   | none yet — see Phase 1               | —       | wymaga lokalnego Supabase (`npx supabase start`, CLI 2.122.1 jak w CI)          |
| HTTP smoke    | `scripts/smoke.mjs` (bez zależności) | —       | pełny tryb tylko lokalnie i w CI; na produkcji wyłącznie `SMOKE_MODE=readonly`  |
| e2e           | none yet — see Phase 3               | —       | przeglądarka potrzebna tylko tam, gdzie integracja nie widzi błędu (formularze) |
| accessibility | none yet                             | —       | poza zakresem tego planu; `/dev/ui` sprawdzany ręcznie                          |
| UI literals   | `scripts/check-ui-literals.mjs`      | —       | `npm run lint:ui`, pilnuje tokenów w widokach z `GUARDED_FILES`                 |

Profil bazy testów: **sparse** — Vitest skonfigurowany, 9 plików testów skupionych w `src/lib/`; strony, komponenty i trasy API pokrywa tylko smoke przez HTTP.

**Stack grounding tools (current session):**

- Docs: none — Context7 ani inne MCP z dokumentacją frameworków nie są dostępne w tej sesji; checked: 2026-12-02
- Search: web search (bez Exa.ai) — niewykorzystany na tym etapie, do weryfikacji konfiguracji w fazach 1 i 3; checked: 2026-12-02
- Runtime/browser: Claude in Chrome (przeglądarka) — możliwy do eksploracji UI w fazie 3, bez Playwright MCP; checked: 2026-12-02
- Provider/platform: none — brak MCP Supabase/Cloudflare; `gh` niezalogowany, stan CI czytany z publicznego API GitHuba; checked: 2026-12-02

## 5. Quality Gates

Dwie granice: **merge** na `main` chroni ruleset (PR wymagany, checki `ci` + `smoke`); **deploy** chroni `build:gated`, który Workers Builds uruchamia przed każdym deployem (`main` = produkcja). Testy wymagające Dockera (pgTAP, smoke, scenariusz, e2e) nie mogą trafić do `build:gated` — chroni je ruleset.

| Gate                                                                     | Where                                                                                                                                                     | Required?                   | Catches                                              |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------- | ---------------------------------------------------- |
| lint (`npm run lint`; staged: `eslint --fix`)                            | pre-commit (staged `*.{ts,tsx,astro}`) + `build:gated` + CI `ci`                                                                                          | required (ruleset + deploy) | składnia, reguły ESLint                              |
| UI literals (`npm run lint:ui`)                                          | pre-commit (staged) + `build:gated` + CI `ci`                                                                                                             | required (ruleset + deploy) | surowe kolory i wartości w widokach                  |
| typecheck (`astro check`)                                                | `build:gated` + CI `ci` (nie pre-commit)                                                                                                                  | required (ruleset + deploy) | typy                                                 |
| unit (`npm test`)                                                        | `build:gated` + CI `ci`                                                                                                                                   | required (ruleset + deploy) | regresje czystej logiki, reguła bezpiecznika         |
| pgTAP (`npm run test:db` = `supabase test db --local`)                   | CI `smoke`                                                                                                                                                | required (ruleset)          | izolacja danych (RLS), limity w bazie                |
| HTTP smoke (`npm run smoke`) z lokalnym Supabase                         | CI `smoke`                                                                                                                                                | required (ruleset)          | zepsuty przepływ auth i CRUD na zbudowanej aplikacji |
| integration: scenariusz oceny (`npm run scenario`)                       | CI `smoke`                                                                                                                                                | required (ruleset)          | dane → ocena, oznaczenia na liście                   |
| e2e na krytycznych ścieżkach (`npm run test:e2e`)                        | CI `smoke`                                                                                                                                                | required (ruleset)          | zepsute formularze i ścieżki w przeglądarce          |
| bezpiecznik „nie zapisuj na produkcji” (`src/lib/local-target.ts`)       | każde uruchomienie smoke `full` / scenariusza / e2e + CI `smoke` (krok `smoke.invalid` → kod 2)                                                           | required (ruleset)          | testy zapisujące wycelowane w produkcję              |
| hooki agenta (Claude Code, `.claude/hooks/`; dowód `npm run test:hooks`) | po edycji (`eslint` + UI literals edytowanego pliku) + koniec tury (zmienione pliki: `eslint` + UI literals; `npm test`; `astro check`; jedno ponowienie) | required (agent loop)       | błędy lint/typów/testów, zanim agent odda pracę      |
| readonly smoke po deployu (`SMOKE_MODE=readonly`)                        | ręcznie po merge na `main`                                                                                                                                | optional                    | błędy środowiska produkcyjnego                       |

## 6. Cookbook Patterns

Jak dodawać nowe testy w tym projekcie. Każda podsekcja wypełnia się po wdrożeniu odpowiedniej fazy; wcześniej brzmi „TBD — see §3 Phase N”.

### 6.1 Adding a unit test

- **Location**: obok modułu w `src/lib/`, nazwa `<moduł>.test.ts` (tylko czyste moduły, bez Supabase).
- **Reference test**: `src/lib/readiness.test.ts` (przykład referencyjny z PRD = 85).
- **Run locally**: `npm test`.
- **Granice reguły oceny**: oczekiwany wynik wylicz ręcznie z tabel PRD (Business Logic → Parametry reguły) i decyzji F1 (punkty składowych zaokrąglane do 0,01 przed sumą, `context/archive/2026-11-25-readiness-score/reviews/impl-review.md`), a wyliczenie wpisz w komentarz testu. Nigdy nie licz oczekiwanej wartości przez `computeReadiness` ani przepisany z niej wzór. Archiwalne „zaokrąglenie tylko końcowe” (`readiness-score/plan.md`) jest nieaktualne.
- **Dane z kontrolowanymi składowymi**: bieg płaski (przewyższenie 25 pkt), data ≥ 12 tygodni od dziś (poziom 50%), po jednym treningu w 4 tygodniach (regularność 0 pkt) — zostają tylko najdłuższy trening i objętość. Wzorzec: `describe("computeReadiness — wynik na granicy kategorii")` w `src/lib/readiness.test.ts`.
- **Dowód, że test chroni**: przed commitem zepsuj chronione zachowanie w `src/lib/readiness.ts` (np. usuń zaokrąglenie składowych), uruchom `npx vitest run src/lib/readiness.test.ts`, potwierdź czerwony wynik, przywróć `git checkout -- src/lib/readiness.ts`.

### 6.2 Adding an integration test (dane → ocena, lokalny Supabase)

- **Warstwa**: scenariusz HTTP na zbudowanej aplikacji (`npm run preview`) z lokalnym Supabase — bez Vitest i bez klienta Supabase w testach. Reference: `scripts/readiness-scenario.mjs` (`npm run scenario`), wzorzec techniczny jak `scripts/smoke.mjs` (cookie jar na biegacza, `redirect: "manual"`, `Origin`, formularz urlencoded).
- **Dane**: zapisuj przez trasy aplikacji (`/api/workouts`, `/api/target-race`), daty licz względem „dziś” Europe/Warsaw, żeby wynik nie zależał od dnia uruchomienia. Unikalne e-maile na uruchomienie; bez sprzątania (lokalny Supabase jest efemeryczny).
- **Wyrocznia**: niezależna od kodu — przykład referencyjny PRD (85, „Gotowy”) albo ręczne wyliczenie. Asercje na HTML: wynik z karty oceny, id z linków `/workouts/<id>/edit` (na stronach 2+ z `?page=N`), oznaczenie „Liczy się do oceny” / `sr-only` „Nie liczy się do oceny”.
- **Bezpiecznik**: pierwsza instrukcja skryptu odrzuca `BASE_URL` spoza `localhost` / `127.0.0.1` / `[::1]` (kod 2, zero żądań).
- **Lokalnie**: procedura z `context/foundation/lessons.md` („Local full smoke…”): `.dev.vars` na lokalny Supabase przed buildem, preview na własnym wolnym porcie, zatrzymanie własnego procesu po PID z `.astro/preview.json`. **CI**: job `smoke`, w tym samym kroku co start preview.
- **Dowód, że test chroni**: zepsuj kod aplikacji, przebuduj, uruchom scenariusz — ma być czerwony; przywróć i przebuduj.

### 6.3 Adding a test for a new per-runner table or API route

- **Nowa tabela biegacza**: strażnik katalogu w `supabase/tests/rls_isolation.test.sql` sam wymusi RLS i FK `user_id → auth.users on delete cascade` (test padnie, zanim zapomnisz). Dopisz w tym pliku przypadki izolacji dla nowej tabeli: jako inny biegacz (`set local role authenticated` + `request.jwt.claims` z `sub`) select/update/delete cudzego wiersza → 0 wierszy, insert z cudzym `user_id` → `42501`, kontrola „widzę własne dane”, a po `delete_own_account()` wiersze znikają kaskadą. Skutek update/delete sprawdzaj jako właściciel (`reset role`), nie przez licznik w tej samej roli.
- **Dlaczego w SQL, nie przez HTTP**: serwisy filtrują listy jawnie po `user_id`, więc test przez aplikację przejdzie nawet bez polityki select — tylko test w bazie rozdziela te warstwy.
- **Nowe pole lub trasa z walidacją**: przypadki granic w `src/lib/validation/<schemat>.test.ts` (wzorzec: `workout.test.ts`, `target-race.test.ts`) — po obu stronach limitu, asercja na kodzie z `*ErrorCode(issues)`, limity produktu jako literały (nie importowane stałe). Gdy pole ma `check` w bazie, dopisz granicę w `supabase/tests/check_constraints.test.sql` (`throws_ok … '23514'` / `lives_ok`).
- **Parametry adresu** (`?error=`, `?notice=`, `next`): nowe klucze tylko przez istniejące funkcje z listy dozwolonych (`*ErrorMessage`, `*NoticeMessage`, `safeNextPath`) — ich testy już pilnują odbijania tekstu.
- **Dowód, że test chroni**: na lokalnej bazie wprowadź prawdziwy wyciek (polityka `using (true)`, `grant … to anon`, tabela bez RLS, poluzowany `check`), uruchom `npm run test:db` — ma być czerwono; przywróć (definicja z migracji albo `npx supabase db reset`). Usunięcie polityki to nie wyciek — RLS wtedy odmawia wszystkiego.

### 6.4 Adding an e2e test

- **Kiedy e2e**: tylko dla granicy przeglądarka ↔ trasa, której nie widzą unit, SQL ani scenariusz HTTP — wyspa React z natywnym POST (nazwy pól = `id`), hydratacja, przekierowania po wysłaniu formularza. Kody `?error=`, `next`, walidacja serwera i wynik z danych w bazie zostają na niższych warstwach.
- **Jak**: `/10x-e2e <change-id> phase N` (eksploracja przez `playwright-cli`, przegląd pod 5 antywzorców, celowe zepsucie). Stos, port, polecenia i bezpiecznik: `context/foundation/test-stack.md` (`## E2E`). Uruchomienie: `npm run test:e2e`; lokalnie `.dev.vars` na lokalny Supabase przed buildem (lessons.md) — config odmawia startu przy nielokalnym Supabase.
- **Wzorce** (`tests/e2e/`): `seed.spec.ts` (sesja z `setup`), `signin-wrong-password.spec.ts` i `signin-empty-fields.spec.ts` (niezalogowany: `test.use({ storageState: { cookies: [], origins: [] } })`), `readiness-form.spec.ts` (stan przez API, akcja przez UI). Locatory `getByRole`/`getByLabel` — „Hasło” zawsze z `{ exact: true }` (koliduje z „Pokaż hasło” i „Powtórz hasło”). Przed pierwszym wpisaniem do formularza tworzącego dane: `waitForHydration` (`tests/e2e/hydration.ts`), bez ponawiania.
- **Dane**: test zapisujący zakłada własne konto (unikalny e-mail), seed przez `page.request` (te same ciasteczka co przeglądarka) z nagłówkiem `Origin` = `baseURL` (Astro `checkOrigin`), sprzątanie w `afterEach` przez `/api/account/delete` z asercją — działa też po czerwonym przebiegu. Daty względem „dziś” Warsaw, kalendarzowo. Konto z projektu `setup` (`e2e-<czas>@test.local`) zostaje w lokalnej bazie — świadomie (CI niszczy bazę `supabase stop --no-backup`).
- **Wyrocznia**: teksty z list dozwolonych (kontrakt UI) albo wynik wyliczony ręcznie z PRD + F1, wpisany w komentarzu testu.
- **Dowód, że test chroni**: zmień `id` pola formularza, usuń `client:load` albo komponent błędu, uruchom na zimnym serwerze (port wolny) — test ma paść na swojej asercji, nie na przekroczeniu czasu; przywróć i sprawdź brak pozostałości w `auth.users`.

### 6.5 Running write tests safely

- **Testy SQL**: zawsze `npm run test:db` (`supabase test db --local`), nigdy `--linked` ani `--db-url` produkcji — repo jest powiązane z produkcyjnym projektem Supabase. Każdy plik w `supabase/tests/` to jedna transakcja `begin … rollback`, więc nie zostawia danych.
- **Scenariusz HTTP**: `scripts/readiness-scenario.mjs` odmawia (kod 2) bez jawnego `BASE_URL`, dla hosta spoza localhost i gdy `.dev.vars` wskazuje Supabase spoza localhost; przerywa po nieudanej rejestracji/logowaniu. Nowy skrypt zapisujący kopiuje ten bezpiecznik jako pierwszą instrukcję.
- **Smoke**: pełny tryb odmawia (kod 2, zero żądań) bez jawnego, lokalnego `BASE_URL` i lokalnego Supabase w `.dev.vars` (repo + `dist/server`); `SMOKE_MODE=readonly` działa wszędzie, także na produkcji. Lokalnie: procedura z lessons.md. Nowy skrypt zapisujący używa reguły z `src/lib/local-target.ts` jako pierwszej instrukcji.
- **Hooki agenta**: `.claude/hooks/lint-edited-file.mjs` (po każdej edycji `Write|Edit`: `eslint --quiet` + UI literals tylko edytowanego pliku) i `.claude/hooks/end-of-turn.mjs` (Stop: `eslint` + UI literals zmienionych plików z `git diff`, także zmienionych przez Bash; cały `npm test`; `astro check`; najwyżej jedno ponowienie przez `stop_hook_active`). Sygnał do agenta: exit 2 + stderr. Skrypty w Node (Git Bash na Windows nie ma `jq`). Zmiana hooka → `npm run test:hooks` (`scripts/__tests__/agent-hooks.test.mjs`, narzędzia zaślepione, ~35 s); po zmianie `settings.json` zrestartuj sesję.

### 6.6 Per-rollout-phase notes

- **Faza 1 (2026-12-02)**: ryzyko #3 było w większości pokryte już wcześniej (24 przypadki); dołożono tylko granice kategorii przez całą regułę, niecałkowite tygodnie i próg regularności. Lista i ocena dzielą jedną funkcję okna (`isCountedTowardScore`) — scenariusz to utrwala. Przy lokalnym uruchamianiu `TaskStop`/zamknięcie `npm` nie zabija procesu preview — sprawdź port i zatrzymaj PID z `.astro/preview.json`, inaczej testujesz stary build.
- **Faza 2 (2026-12-02)**: odbijanie `?error=` / `?notice=` / `next` było już dobrze pokryte — realne luki to granice pól (54 nowe przypadki unit) i izolacja w samej bazie (pgTAP, 42 asercje). Pierwsza próba mutacji z planu („usuń politykę select”) nie była wyciekiem i słusznie nie czerwieniła testów — mutacje RLS muszą poszerzać dostęp. Baza świadomie nie ma `check` dla dat (trening z przyszłości, bieg z przeszłości) — to dotyczy tylko własnych danych biegacza.
- **Faza 3 (2026-12-02)**: lokalnie rejestracja od razu zakłada sesję (bez potwierdzania e-maila), więc setup czyści ciasteczka przed logowaniem przez formularz. Bez `client:load` formularz logowania nadal działa natywnym POST — brak hydratacji wykrywa tylko test walidacji klienta. `playwright-cli open` otwiera nową sesję bez ciasteczek; w obrębie sesji nawiguj `goto`. Astro 7 preview przy agencie AI ucieka do demona — `ASTRO_PREVIEW_BACKGROUND=1` trzyma go na pierwszym planie. W CI Astro 7 pozwala na jeden `astro preview` naraz w projekcie (niezależnie od portu) — przed e2e job `smoke` zatrzymuje preview ze smoke (`npx astro preview stop`); lokalnie przed `npm run test:e2e` nie może działać żaden inny preview tego projektu.
- **Faza 4 (2026-12-02)**: bezpiecznik zapisu to jedna reguła (`src/lib/local-target.ts`) dla smoke `full`, scenariusza i e2e, a CI pilnuje jej negatywnym krokiem (`smoke.invalid` → kod 2). Hooki agenta są w Node, bo Git Bash na Windows nie ma `jq`. Pełny `npm test` (4 s) na koniec tury zamiast `vitest related` — łapie też czerwony test w module tylko zaimportowanym. Koniec tury pomija tury bez zmian i ze zmianami tylko w `*.md`; gdy w drzewie wisi niezacommitowany kod, każda tura (także pytanie) kosztuje ~35 s sprawdzeń. Test hooków jest poza `npm test` / `build:gated` (te obejmują tylko czyste moduły `src/lib`).

## 7. What We Deliberately Don't Test

- **Strona główna i ilustracja** — statyczna treść, małe ryzyko. Do ponownej oceny, jeśli strona główna zacznie pokazywać dane biegacza. (Source: Phase 2 interview Q5.)

## 8. Freshness Ledger

- Strategy (§1–§5) last reviewed: 2026-12-02
- Stack versions last verified: 2026-12-02
- AI-native tool references last verified: 2026-12-02

Refresh (`/10x-test-plan --refresh`) when:

- a new top-3 risk surfaces from the roadmap or archive,
- a recommended tool's `checked:` date is older than three months,
- the project's tech stack changes (new framework, new test runner),
- §7 negative-space no longer matches what the team believes.
