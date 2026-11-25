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

## 10xDevs AI Toolkit — Module 1, Lesson 3

Scaffold the project for the stack you picked in Lesson 2, with the **bootstrap chain**:

```
(/10x-init  →  /10x-shape  →  /10x-prd)  →  /10x-tech-stack-selector  →  /10x-bootstrapper
```

The PRD chain ships from Lesson 1 and the tech-stack-selector ships from Lesson 2 — both re-included in this lesson so you can fix the PRD or swap the stack mid-flight. `/10x-bootstrapper` is the lesson's main topic. The chain ends here in v1; a future Lesson 4 will set up agent context (`CLAUDE.md`, `AGENTS.md`).

### Task Router — Where to start

| Skill                                                                | Use it when                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bootstrap (lesson focus)**                                         |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `/10x-bootstrapper`                                                  | You have a hand-off at `context/foundation/tech-stack.md` (written by `/10x-tech-stack-selector`) and you are ready to scaffold the project into the current directory. The skill reads the hand-off, looks up the chosen card in the starter registry, runs its CLI through one of three cwd strategies (scaffold into a temp directory then move files up; scaffold directly into the current directory; clone a starter repo without keeping its git history), preserves `context/` always, sidelines other clashes as `.scaffold` siblings, runs a light pre-scaffold recency check and a deeper post-scaffold audit, and writes a verification log to `context/changes/bootstrap-verification/verification.md`. Use AFTER `/10x-tech-stack-selector`. |
| **Re-run upstream if needed**                                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `/10x-init` / `/10x-shape` / `/10x-prd` / `/10x-tech-stack-selector` | Bundled so you can fix the PRD or swap the stack mid-flight. If `/10x-bootstrapper` surfaces a registry-drift refusal or you change your mind on the starter, re-run `/10x-tech-stack-selector` to regenerate `tech-stack.md` and re-invoke.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### How the chain hands off

- `/10x-tech-stack-selector` (Lesson 2) writes `context/foundation/tech-stack.md` with a 4-key frontmatter (`starter_id`, `package_manager`, `project_name`, `hints`) plus a one-paragraph `## Why this stack` body.
- `/10x-bootstrapper` reads that file FULLY (no fallback to conversation history). If it is absent, the skill refuses with a one-sentence redirect to `/10x-tech-stack-selector` and stops — no inline mini-handoff, no standalone-mode in v1.
- The chosen `starter_id` is looked up in `/skills/10x-tech-stack-selector/references/starter-registry.yaml`. The skill consumes that registry; it does not own it. A CI validator (`scripts/validate-starter-registry-sync.mjs`) prevents bootstrapper from referencing a `starter_id` absent from the registry.
- The skill writes `context/changes/bootstrap-verification/verification.md` as the audit-trail log for the run. Schema in `/skills/10x-bootstrapper/references/verification-log-schema.md`.

### What bootstrapper captures (and what it does NOT)

- **Captured (v1)**: scaffold via the chosen card's `cmd_template` (CLI delegation, not inline file generation), three cwd strategies dispatched from `bootstrapper-config.yaml` (`subdir-then-move`, `native-cwd`, `git-clone`), strict conflict policy producing `.scaffold` siblings + always preserving `context/`, two verification slots (light pre-scaffold recency check + deep post-scaffold language-aware audit), severity-tiered audit summary, full verification log on disk.
- **NOT captured in v1 (deliberate)**: `AGENTS.md` / `CLAUDE.md` generation (deferred to a future Lesson 4 — "Memory Architecture"); per-starter cert-element placement overlays (live with the future agent-context skill, not here); CI workflow files; AI-as-bridge fallback for stacks outside the registry (deferred to v2 — in v1 chain-mode tech-stack-selector already gates on the registry, so the case cannot arise); standalone-mode where the user names a stack inline without a hand-off (deferred to v2); compensation actions for `bootstrapper_confidence: best-effort` or `quality_override: true` (surfaced in conversation but no automated follow-up — that, too, is the future memory-architecture skill's job).

### The conflict policy

When the skill moves files from a temp scaffold directory up into your current working directory, it applies a strict matrix:

- **`context/**`** — anything the scaffold tried to write under `context/` is **dropped**. Your `context/` is the source of truth for the bootstrap chain (PRD, tech-stack hand-off, plans, frames) and is never overwritten.
- **`.gitignore`** — append-merged: your existing lines stay in order, then the scaffold's lines are de-duped against your set and appended with a separator comment. Git's ignore semantics are additive, so combining is safe.
- **`package.json`, `README.md`, `CLAUDE.md`, `AGENTS.md`, root-level `*.md`** — your existing file wins; the scaffold's copy lands as `<filename>.scaffold` sibling. You can `diff README.md README.md.scaffold` to see what the starter shipped vs what you had.
- **Anything else** — moves silently if no conflict, sidelined as `<filename>.scaffold` if there is one. The matrix never deletes user files.

For the `git-clone` strategy (10x-astro-starter and similar): the cloned `.git/` is deleted before move-up, so the upstream starter's history does not leak into your repo. You initialise your own history afterwards (`git init`).

### Verification log

Every run writes `context/changes/bootstrap-verification/verification.md`. Sections:

- **`## Hand-off`** — verbatim copy of the tech-stack.md frontmatter and `## Why this stack` body.
- **`## Pre-scaffold verification`** — recency findings table (npm package version + `time.modified` for JS starters; GitHub `pushed_at` for any starter with a GitHub `docs_url`).
- **`## Scaffold log`** — the resolved CLI invocation, exit code, files moved, conflicts surfaced as `.scaffold` siblings, `.gitignore` handling.
- **`## Post-scaffold audit`** — full per-language audit output (`npm audit --json` for JS, `pip-audit` for Python, `cargo audit` for Rust, etc.). Severity-tiered: CRITICAL and HIGH surfaced inline in chat, MODERATE and LOW log-only. Direct-vs-transitive split where the tool supports it.
- **`## Hints recorded but not acted on`** — every hint from the hand-off bootstrapper read but did not act on in v1. Audit-trail completeness for the future memory-architecture skill.
- **`## Next steps`** — pointer text. v1 names "your project is scaffolded and verified — happy hacking" and flags the future Lesson 4 skill as the next chain link.

The folder (`context/changes/bootstrap-verification/`) deliberately has no `change.md`. Bootstrap runs are one-shot artifacts, not tracked workflow changes — the folder hosts the log and nothing else. Re-runs apply a warn-and-confirm guard before overwriting; the escape hatch is `verification-v2.md` (and so on).

### Foundation paths used by this lesson

- `context/foundation/tech-stack.md` — input (from Lesson 2)
- `context/changes/bootstrap-verification/verification.md` — output (the audit-trail log)
- `context/foundation/lessons.md` — recurring rules & pitfalls
- `docs/reference/contract-surfaces.md` — load-bearing names registry

### Universal language

The shipped skill carries no 10xDevs / cohort / certification references. The post-scaffold audit dispatches by `language_family` against a small lookup table; cohorts whose stack lands in `java`, `php`, `dart`, or a multi-language combination see a "no built-in audit tool for this ecosystem" log line and a recommended external tool, not a fake "0 findings" record.

<!-- END @przeprogramowani/10x-cli -->
