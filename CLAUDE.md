# Rules for AI

This file provides guidance to AI Agent when working with code in this repository.

## Hard rules

- API routes must export `const prerender = false`.
- **API routes**: use uppercase `GET`, `POST` exports; validate input with zod.
- **Supabase migrations**: `supabase/migrations/` using naming format `YYYYMMDDHHmmss_short_description.sql`. Always enable RLS on new tables with granular per-operation, per-role policies.
- **React**: no Next.js directives ("use client" etc.). Extract hooks to `src/components/hooks/`.
- Skills must not write to `context/archive/`. Archived changes are immutable; if a resolved target path starts with `context/archive/`, abort with: "This change is archived. Open a new change with `/10x-new` instead."

## Commands

- `npm run dev` — start dev server (Cloudflare workerd runtime)
- `npm run build` — production build (SSR via `@astrojs/cloudflare`)
- `npm run preview` — preview production build
- `npm test` — vitest unit tests (`src/**/*.test.ts`, pure modules in `src/lib/` only); part of `build:gated`
- `npm run lint` — ESLint with type-checked rules
- `npm run lint:fix` — auto-fix lint issues
- `npm run format` — Prettier (includes prettier-plugin-astro + prettier-plugin-tailwindcss)
- `npm run smoke` — dependency-free auth-flow smoke test (`scripts/smoke.mjs`) against a running server, `BASE_URL` env (default `http://localhost:4321`). Run after dependency upgrades; CI runs it against the production preview with a local Supabase.

Pre-commit hooks: husky + lint-staged runs `eslint --fix` on `*.{ts,tsx,astro}` and `prettier --write` on `*.{json,css,md}`.

## Architecture

**Astro 7 SSR app** with React 19 islands, Tailwind 4, Supabase auth, and shadcn/ui components. Deployed to Cloudflare Workers.

### Rendering mode

Full server-side rendering (`output: "server"` in astro.config.mjs). All pages are server-rendered by default.

### Auth flow

- `src/lib/supabase.ts` — creates a Supabase SSR client using `@supabase/ssr` with cookie-based sessions. Uses `astro:env/server` for `SUPABASE_URL` and `SUPABASE_KEY` (server-only secrets declared in astro.config.mjs `env.schema`).
- `src/middleware.ts` — runs on every request, resolves the current user, attaches to `context.locals.user`. Redirects unauthenticated users away from routes listed in `PROTECTED_ROUTES`.
- API endpoints: `src/pages/api/auth/{signin,signup,signout}.ts`
- Auth pages: `src/pages/auth/{signin,signup,confirm-email}.astro`
- Protected page example: `src/pages/workouts/index.astro` (protected routes: `/workouts`, `/target-race`)

### Key conventions

- **Path alias**: `@/*` maps to `./src/*` (tsconfig paths).
- **Astro components** for static content/layout; **React components** only when interactivity is needed.
- **Tailwind class merging**: use the `cn()` helper from `@/lib/utils` (clsx + tailwind-merge) for conditional/merged class names. Do not concatenate class strings manually.
- **shadcn/ui**: components live in `src/components/ui/`, "new-york" style variant. Install new ones with `npx shadcn@latest add [name]`.
- **Services/helpers** go in `src/lib/` (or `src/lib/services/` for extracted business logic).
- **Shared types** (entities, DTOs) go in `src/types.ts`.

### Environment

- Node.js v26.13.0 (see `.nvmrc`)
- Env vars: `SUPABASE_URL`, `SUPABASE_KEY` (copy `.env.example` to `.env` for Node, or `.dev.vars` for Cloudflare local dev)
- Local Supabase: `npx supabase start` (requires Docker)
- Cloudflare local dev: secrets go in `.dev.vars` (gitignored)
- Deploy: `npx wrangler deploy` (requires Cloudflare account + `wrangler` auth)

## CI

GitHub Actions workflow (`.github/workflows/ci.yml`) runs lint + build on every push and PR to main. Requires `SUPABASE_URL` and `SUPABASE_KEY` repository secrets for the build step.

## UI

- **Tokens**: `src/styles/global.css`. The app runs in `.dark` (`<html class="dark">` in `src/layouts/Layout.astro`). A new colour is a role added to both `:root` and `.dark`, then published through `@theme inline` as `--color-*` via `var()` — never a raw colour in `@theme inline`. Raw values and their sources: `tokens.md` in `context/archive/*-ui-workouts-new/` and `context/archive/*-ui-workouts-list/` (or under `context/changes/` before archiving).
- **Components**: check `src/components/ui/` before creating a component; add missing ones with `npx shadcn@latest add <name>` (then fix imports to `cn` from `@/lib/utils` and prefer single `@radix-ui/react-*` packages). Shared form parts: `FormField`, `SubmitButton`, `ServerError` in `src/components/auth/`.
- **No literals in views**: no palette classes (`bg-purple-600`, `text-white/80`), no hex/rgb/hsl/oklch, no arbitrary values (`p-[13px]`). Use role classes (`bg-primary`, `text-muted-foreground`, `text-link`, `border-input`, `text-destructive`). `npm run lint:ui` (`scripts/check-ui-literals.mjs`, also in `build:gated` and pre-commit) enforces this on the files in its `GUARDED_FILES` list — add each view you clean.
- **Logo**: `src/components/Logo.astro` (props `size`, `title`; colours from tokens) — reuse it, do not draw a new one. The home illustration is `src/components/HomeIllustration.astro`. `public/favicon.svg` repeats the logo with fixed hex colours (a favicon cannot read CSS tokens); their sources are in `context/archive/*-ui-home/tokens.md` (or `context/changes/ui-home/tokens.md` before archiving) — update it when `--background`, `--primary`, `--link` or `--foreground` change.
- **Status**: positive state uses the `--success` role via `<Badge variant="success">` (`src/components/ui/badge.tsx`); do not add another green.
- **Astro + React components**: in `.astro` files a link styled as a button is `<a class:list={buttonVariants()}>` (the Astro ESLint rule rewrites `class={...}` to `class:list`), not `<Button asChild>` (Astro passes children as static HTML, Radix `Slot` needs a React element). React components that take JSX props (e.g. `icon={<Plus />}`) cannot be used directly from `.astro`; wrap them in a `.tsx` component (see `src/components/dev/KitchenSink.tsx`).
- **Language**: all UI text is Polish (`<html lang="pl">`) — headings, labels, placeholders, validation, pending texts, `<title>`. Auth pages (`/auth/*`) use `src/layouts/AuthLayout.astro` (logo link to `/`, `Card`, `icon`/`footer` slots). Auth routes redirect with `?error=<code>` from `authErrorCode` and pages render it only through `authErrorMessageForCode` (`src/lib/auth-errors.ts`, allowlist of `error.code`); never put `error.message` or any text into `?error=`.
- **Readiness score**: the rule lives only in `src/lib/readiness.ts` (`computeReadiness(workouts, race, today)`, pure, no Supabase); pages load data and render `src/components/target-race/ReadinessCard.astro`. Week = 7-day block back from today (`scoringWeekIndex` in `src/lib/dates.ts`). Any change to the rule keeps `npm test` green, including the PRD reference example (= 85, „Gotowy”). Warning state uses the `--warning` role (`<Badge variant="warning">`, `bg-warning/20`), not an amber palette.
- **Error and return parameters**: `?error=` carries a code from an allowlist, never text — routes redirect with a key (`authErrorCode`, `workoutErrorCode`, `targetRaceErrorCode`) and pages render only the mapped message (`authErrorMessageForCode`, `workoutErrorMessage`, `targetRaceErrorMessage`); unknown codes fall back to a generic message. `?notice=` (success after an action) works the same way: a key from `workoutNoticeMessage` / `accountNoticeMessage` (`src/lib/notices.ts`, allowlists), rendered by `Notice.astro` with the `--success` role; unknown keys render nothing. Return-after-login goes only through `safeNextPath` in `src/lib/routes.ts`; a new protected page is added to `PROTECTED_ROUTES` there (middleware and `next` read the same list).
- **Workout actions**: edit is the page `/workouts/[id]/edit` (same `WorkoutForm` with `initialValues`/`action`); delete goes only through `DeleteWorkoutButton` (two-step confirm in place, focus moves to confirm and back on „Anuluj”), both rendered by `WorkoutActions.astro` in the `actions` slot of `WorkoutListItem`. Do not add a delete without confirmation or a dialog dependency. Another runner's or a missing workout is 404 on pages and `?error=notFound` from routes — never reveal which.
- **Account deletion**: only on `/account` through `DeleteAccountForm` (button unlocks after typing the account e-mail, `emailMatches` in `src/lib/validation/account.ts`, re-checked by `POST /api/account/delete`). The route calls the SQL function `public.delete_own_account()` (`security definer`, no arguments, `search_path = ''`, execute only for `authenticated`); data goes by `on delete cascade`, so a new per-user table needs `user_id ... references auth.users (id) on delete cascade`. Never put a service-role/secret key in the Worker for this. After deletion: `signOut({ scope: "local" })` and `/?notice=accountDeleted`.
- **Forms with native POST**: loading state comes from `useSubmitPending` (`src/components/hooks/`), passed to `SubmitButton` as `pending`. Do not use `useFormStatus` — it only tracks function actions.
- **Kitchen sink**: `/dev/ui` (dev only, 404 in production) shows the workout form in all 7 states (default, hover, focus-visible, disabled, error, empty, loading) and the workouts list (`WorkoutListItem` with `WorkoutActions` incl. the delete confirm step, `WorkoutsEmptyState`, load error, `?notice=` messages, `notFound` error) and account deletion (`DeleteAccountForm`: empty/locked, matching e-mail, `emailMismatch`, loading; `accountDeleted` notice) on sample data. Screenshot it at desktop and 375px after visual changes.

<!-- BEGIN @przeprogramowani/10x-cli -->

## 10xDevs AI Toolkit - Module 3, Lesson 2

Lesson 2 is about **writing tests that actually protect code** — not just maximise coverage. The oracle problem and vibe-testing anti-patterns explain why LLM-generated tests fail on real code; the risk-first quality contract from Lesson 1 is the fix.

```
context/foundation/test-plan.md (§3 Phased Rollout)
        │
        ▼  (one rollout phase at a time)
   /10x-research  ──►  research.md  (oracle source: what code should do, not what it does)
        │
        ▼
   /10x-plan  ──►  plan.md  (cost × signal, two-layer strategy, ordered phases)
        │
        ▼
   /10x-implement  or  /10x-tdd   ──►  working tests + §6 cookbook update
```

`/10x-tdd` is an **optional test-first mode**, not a replacement for the chain. It reads the same `plan.md`, writes to the same `## Progress` section, and covers the same phases as `/10x-implement`. Use it only when you can name the first failing assertion before writing any code.

### Task Router — Where to start

| Skill / Prompt               | Use it when                                                                                                                                                                                                                                                                                       |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/10x-research`              | Before writing any test for a risk. Research produces the oracle — what behaviour a test must prove — from sources (PRD, tech-stack, docs), not from the implementation shape. Also reveals whether a risk is already covered or has two separate faces (one safe, one real).                     |
| `/10x-plan`                  | Research is done. Plan decomposes the risk into ordered phases: environment setup first, then rules that depend on it, then hermetic stubs for failures that real infra cannot trigger, then cookbook update. Each phase names the behaviour it asserts and the regression it catches.            |
| `/10x-implement`             | Default executor for plan phases. Use for environment setup, existing code, scaffolding, and any phase where you cannot define a red test before writing code.                                                                                                                                    |
| `/10x-tdd`                   | Optional. Use instead of `/10x-implement` for a phase where you can name the first red test in one sentence. Agent writes the failing test first, then the minimal code to green it, then refactors. Stops at the assertion before touching the implementation — that pause is the point.         |
| `m3l2-ad-hoc-testing` prompt | You have a single file and want tests now, without the full research→plan→implement cycle. The prompt forces oracle-from-sources (reads PRD + TECH_STACK before asserting), behavioural assertions, edge cases from risk, and a regression table. Use it knowing you are trading depth for speed. |

### When to use `/10x-tdd` vs `/10x-implement`

The deciding question: _Can you name the first red test in one sentence?_

Good conditions for `/10x-tdd`:

- "promuje wyłącznie drafty w stanie `accepted`, a `pending`/`rejected` nigdy nie trafiają do talii"
- "zwraca `ok: true` i loguje `orphan_review_state`, gdy upsert stanu powtórek padnie w trakcie zapisu"
- "zwraca 401, gdy użytkownik nie ma dostępu do kursu"
- "resetuje interwał powtórki do jednego dnia, gdy ocena wynosi 0"

Each of these names an observable outcome, not an internal detail. If you cannot produce a sentence like this, stay on `/10x-implement` or return to `/10x-research`.

`/10x-tdd` is **not suited** for: environment setup, CI/CD config, documentation, thin wiring where the test would just rewrite the implementation, or a spike where you are still discovering the contract.

You can mix both modes in one plan:

```
/10x-implement <change-id> phase 1   # environment
/10x-tdd       <change-id> phase 2   # contract (new code)
/10x-tdd       <change-id> phase 3   # contract (API endpoint)
/10x-implement <change-id> phase 4   # cookbook + plan sync
```

Both write progress to the same `## Progress` section in `plan.md`.

### Two-layer test strategy (cost × signal)

For each risk, pick the **cheapest test that gives a real signal**. Do not default to e2e "because it's safest", and do not chase coverage percentage.

| Layer                              | When to use                                                                                              | When NOT to use                                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Integration (real DB / real infra) | The rule involves DB constraints, cascades, real SQL, or unique constraints that a mock would lie about. | Auth flows gated by RLS that belong to a separate phase; anything where setup cost exceeds signal value. |
| Hermetic (stub client)             | Partial failures that real infra cannot trigger easily (e.g. second operation in a sequence fails).      | Rules that depend on actual DB state — a stub will lie about constraint violations and cascades.         |

A non-atomic save sequence (multiple independent operations without a transaction) means: write hermetic tests for partial-failure branches, not integration tests that force a mid-sequence error.

### Oracle rules

- The oracle — what the code _should_ do — must come from sources: PRD, docs, tech-stack constraints, domain knowledge. It must **not** come from reading the implementation.
- If the implementation has a bug, copying its output as the expected value produces a mirror test that passes against the bug.
- When sources do not resolve the expected behaviour unambiguously, **stop and ask** rather than guessing.
- Research's job is to surface the oracle before any test is written.

### Vibe-testing anti-patterns to avoid

| Anti-pattern          | How it looks                                                                  | What to do instead                                                                               |
| --------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Mirror implementation | Assertion computes the expected value with the same logic as the tested code. | Assert against a value derived from the oracle (PRD / domain rule), not from the implementation. |
| Happy paths only      | Tests only pass valid inputs; edge cases absent.                              | Add at least one edge case per risk: `null`, empty, dependency error, invalid input.             |
| Redundant copies      | Six nearly identical tests checking the same absence of a sentinel.           | One parameterised test (`it.each`) per property; each test catches a different regression.       |

### Mutation testing (Stryker) — selective quality gate

Coverage says "this line was executed". Mutation score says "would a test fail if I broke this line?" Use Stryker as a **selective gate** after a risk phase, not as a CI gate on every commit.

Workflow:

1. Tests pass for the risk phase.
2. Run `npx stryker run --mutate "path/to/file.ts"` (narrow scope to the changed module).
3. Open the HTML report; find survived mutants.
4. For each survived mutant ask: "Would this change hurt a user or the business?"
   - Yes → add an assertion that kills the mutant.
   - No (equivalent mutant or cosmetic change) → ignore consciously.
5. Do not chase 100% mutation score. A test that pins implementation details to kill a cosmetic mutant is itself a vibe test.

The integration gate can stay **ad hoc** (not on every commit) when running local infra is expensive. Mark it accordingly in `test-plan.md §4`.

### Lesson boundaries

- Do not configure hooks, hook lifecycle, or debugging hooks. That is Lesson 3.
- Do not configure MCP servers, Playwright API, e2e code, or multimodal scenario code. That is Lesson 4.
- Do not run the bug-to-fix-to-regression-test workflow. That is Lesson 5.
- Do not author CI/CD pipelines from scratch. That is Module 1 Lesson 5 / Module 2 Lesson 5.
- Do not run `/10x-test-plan` to change the risk strategy. That is Lesson 1. Use `/10x-test-plan --status` to read current state.
- Do not write tests without a research step unless using the ad-hoc prompt with full awareness of its trade-offs.

### Paths used by this lesson

- `context/foundation/test-plan.md` — §3 rollout state; §6 cookbook (filled in as phases ship)
- `context/changes/<change-id>/research.md` — oracle source per rollout phase
- `context/changes/<change-id>/plan.md` — ordered phases with `## Progress` as execution state
- `.claude/prompts/m3l2-ad-hoc-testing.md` — ad-hoc file-level testing prompt

<!-- END @przeprogramowani/10x-cli -->
