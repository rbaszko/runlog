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

## 10xDevs AI Toolkit - Module 3, Lesson 3 (10xDevs 4.0 Hooks)

Treat a hook as a **quality gate the harness runs for the agent**, not a script you hope the agent notices. Hooks run outside the model, so they survive context compaction and forgotten instructions — but only a hook whose signal actually reaches the agent closes the loop:

```
test-plan.md "Quality Gates" -> pick the moment per gate -> /10x-configure-hook -> prove with sample JSON -> watch the agent fix a deliberate error
```

### Task Router - Where to start

| Skill                                                            | Use it when                                                                                                                                                                                                                                          |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/10x-configure-hook`                                            | Turning the gates from `context/foundation/test-plan.md` into agent hooks, fixing hooks that fire but the agent never reacts to, or auditing an existing hook config. It detects the harness from the repo and carries dated per-harness references. |
| `/10x-test-plan --status`                                        | Read the current gates and rollout state. Changing which gates exist belongs to Lesson 1, not here.                                                                                                                                                  |
| `/10x-new` -> `/10x-research` -> `/10x-plan` -> `/10x-implement` | A hook surfaced a failure the agent cannot fix with a trivial correction (wrong business logic, flaky integration). Open a change instead of looping the hook.                                                                                       |

### Hook lifecycle

1. **Trigger** — an event in the harness: a tool finished editing a file, the agent is about to end its turn.
2. **Matcher** — narrows which tool calls or files the hook reacts to. Not every harness honours matchers the same way.
3. **Handler** — usually a shell command or script that reads the event payload as JSON on stdin.
4. **Signal** — what the hook returns. The exit code, stderr, stdout and JSON fields mean different things in different harnesses, and only one channel per event actually reaches the agent. **The signal channel differs per harness — check the skill's references before writing or reviewing a hook.**

A hook that runs but sends its message down the wrong channel is the most common failure: the user sees "hook error", the agent sees nothing and keeps going.

### Moments and layers

The slower the check, the rarer the moment:

| Moment                               | Typical checks                                                          | Reaches the agent?               |
| ------------------------------------ | ----------------------------------------------------------------------- | -------------------------------- |
| Per edit                             | Lint/format of **the edited file only**; related tests if they are fast | Yes, mid-work                    |
| End of turn (Stop or its equivalent) | Lint + tests for every file changed this turn, whole-project typecheck  | Yes, before the agent hands back |
| Pre-commit (git)                     | Lint + tests on staged files; catches edits made without the agent      | No — blocks the commit           |
| Pre-push (git)                       | Heavier suites, e2e that run locally                                    | No — blocks the push             |
| CI                                   | Integration, shared state, infrastructure you do not have locally       | No — PR feedback                 |

Local layers do not replace CI; each one saves a CI round-trip. Start with one per-edit lint hook and one end-of-turn typecheck, then add layers when you see what escapes.

### Contract

- Read the gates from the "Quality Gates" section of `context/foundation/test-plan.md` (by title, not section number). A gate the plan explicitly defers stays deferred unless the user overrides it — quote the deferral when you ask.
- Per-edit hooks check only the file that was edited. Never run `--fix` or a linter over the whole project on every edit.
- End-of-turn hooks that can send the agent back must stop after one retry (the harness's "already continued" flag or equivalent), so an unfixable error does not loop.
- Per-edit hooks only see the harness's edit tools; a file rewritten through a shell command skips them. The end-of-turn hook re-checks every file changed this turn (`git diff`), so it is the net for those edits.
- Timeouts are usually in **seconds**. Check the unit before copying a number.
- Prove every hook before trusting it: run the script with a sample payload on a deliberately broken file and on a clean one, then revert the error.
- Never overwrite existing hook config silently. Audit it, name the defects, merge, and show the diff.

### Lesson boundaries

- Do not change the risk strategy or the gate definitions — that is Lesson 1 (`/10x-test-plan`).
- Do not write new tests here — hooks only run the tests Lesson 2 produced.
- Do not write E2E scenarios or browser verification — that is Lesson 4.
- Do not author CI pipelines or install git-hook managers unasked; recommend pre-commit/pre-push gates, let the user decide.

<!-- END @przeprogramowani/10x-cli -->
