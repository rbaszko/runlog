# RunLog

[![CI](https://github.com/rbaszko/runlog/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/rbaszko/runlog/actions/workflows/ci.yml)

RunLog helps an ultra runner judge whether their training so far is enough to finish a specific race. The runner enters the target race (distance and elevation gain) and their workouts, and gets a deterministic readiness score built from a small set of rules.

- **Production:** https://runlog.rbaszko.workers.dev
- **Product requirements:** [`context/foundation/prd.md`](context/foundation/prd.md)
- **Deployment plan & history:** [`context/changes/deployment/deployment-plan.md`](context/changes/deployment/deployment-plan.md)

Scaffolded from [10x Astro Starter](https://github.com/przeprogramowani/10x-astro-starter).

## Tech Stack

- [Astro](https://astro.build/) v7 - Modern web framework with server-first rendering
- [React](https://react.dev/) v19 - UI library for interactive components
- [TypeScript](https://www.typescriptlang.org/) v6 - Type-safe JavaScript
- [Tailwind CSS](https://tailwindcss.com/) v4 - Utility-first CSS framework
- [Supabase](https://supabase.com/) - Authentication and backend-as-a-service
- [Cloudflare Workers](https://workers.cloudflare.com/) - Edge deployment runtime

## Prerequisites

- Node.js v26.13.0 (as specified in `.nvmrc`)
- npm (comes with Node.js)

## Getting Started

1. Clone the repository:

```bash
git clone https://github.com/rbaszko/runlog.git
cd runlog
```

2. Install dependencies:

```bash
npm install
```

3. Set up Supabase and configure environment variables — see [Supabase Configuration](#supabase-configuration) below.

4. Create a `.dev.vars` file for local Cloudflare dev secrets:

```bash
cp .env.example .dev.vars
```

`npm run dev` and `npm run preview` run on workerd and read their secrets from `.dev.vars` (gitignored). Production reads the same variables from Worker secrets instead. If `.dev.vars` points at the **production** Supabase project, accounts you create locally land in the production database and use the same e-mail limit. For throwaway testing, point it at a local Supabase.

5. Run the development server:

```bash
npm run dev
```

## Available Scripts

- `npm run dev` - Start development server (Cloudflare workerd runtime)
- `npm run build` - Build for production
- `npm run build:gated` - Lint, `astro check`, then build (the Workers Builds build command)
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint with type-checked rules
- `npm run lint:fix` - Auto-fix ESLint issues
- `npm run format` - Run Prettier
- `npm run smoke` - Smoke test the auth, workouts and target-race flows against a running server (`BASE_URL`, defaults to `http://localhost:4321`)

## Project Structure

```md
.
├── src/
│ ├── layouts/ # Astro layouts
│ ├── pages/ # Astro pages
│ │ └── api/ # API endpoints
│ ├── components/ # UI components (Astro & React)
│ └── assets/ # Static assets
├── public/ # Public assets
├── wrangler.jsonc # Cloudflare Workers config
```

## Supabase Configuration

This project uses [Supabase](https://supabase.com/) for authentication. Environment variables are declared via Astro's `astro:env` schema and are treated as **server-only secrets** — they are never exposed to the client.

### First-time setup (local, no cloud project needed)

Requires [Docker](https://www.docker.com/) and ~7 GB RAM.

1. Create your `.env` file:

```bash
cp .env.example .env
```

2. Initialize the local Supabase project (creates a `supabase/` config folder):

```bash
npx supabase init
```

3. Start the local stack (downloads Docker images on first run):

```bash
npx supabase start
```

4. Copy the credentials printed by the CLI into your `.env` and `.dev.vars`:

```
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_KEY=<anon key from CLI output>
```

5. To stop the stack when done:

```bash
npx supabase stop
```

The local Studio UI is available at `http://localhost:54323`.

### Database schema and migrations

Migrations live in `supabase/migrations/` (`YYYYMMDDHHmmss_short_description.sql`). The app's domain data:

| Table                 | Contents                                                                                                                                                                                                                                                 |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `public.workouts`     | A runner's workouts (date, distance, elevation gain, optional duration). RLS restricts `select`/`insert` to the owner (`user_id = auth.uid()`).                                                                                                          |
| `public.target_races` | A runner's target race (optional name, race date, distance, elevation gain). At most one per runner (`unique (user_id)`): saving upserts, so a new race replaces the old one. RLS restricts `select`/`insert`/`update` to the owner; there is no delete. |

Every new table enables RLS with per-operation, per-role policies. `auth.users` deletes cascade to the runner's rows.

Apply the migrations to a clean local database:

```bash
npx supabase db reset
```

**Production migrations need human approval.** Apply them **before** merging the code that depends on them, because every push to `main` deploys:

```bash
npx supabase link        # once per machine
npx supabase db push
```

Keep migrations expand/contract (add first, remove in a later release). `wrangler rollback` reverts the code but not the database.

### Using a cloud Supabase project instead

If you prefer to use a hosted Supabase project, add these variables to your `.env` and `.dev.vars` files:

| Variable       | Description                                                |
| -------------- | ---------------------------------------------------------- |
| `SUPABASE_URL` | Project URL from Supabase dashboard → Settings → API       |
| `SUPABASE_KEY` | `anon` public key from Supabase dashboard → Settings → API |

```
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_KEY=<anon-key>
```

### Email confirmation in local development

By default Supabase requires email confirmation before a user can sign in. To skip it during local development, turn it off **only in a local or throwaway project**:

1. Open the Supabase dashboard (or local Studio) for that project.
2. Go to **Authentication → Email → Confirm email**.
3. Toggle it **off**.

Users can then sign in right after sign-up, without clicking a confirmation link.

> **Never turn it off in the production project.** The PRD requires confirmed e-mail addresses. Production Auth is configured with Site URL `https://runlog.rbaszko.workers.dev`, that origin plus `/**` as a redirect URL, and built-in SMTP (about 2 e-mails/hour).

### Auth routes

| Route                 | Description                                                              |
| --------------------- | ------------------------------------------------------------------------ |
| `/auth/signin`        | Email/password sign-in form                                              |
| `/auth/signup`        | Email/password sign-up form                                              |
| `/auth/confirm-email` | Post-signup "check your inbox" page                                      |
| `/workouts`           | Workout list (protected: redirects to `/auth/signin` if unauthenticated) |
| `/workouts/new`       | Add a workout (protected)                                                |
| `/target-race`        | Target race (protected)                                                  |

Route protection is handled in `src/middleware.ts`. Add paths to the `PROTECTED_ROUTES` array there to require authentication.

## Deployment & operations

Production: **https://runlog.rbaszko.workers.dev**. It is the Cloudflare Worker `runlog`, backed by a hosted Supabase project in the EU (Frankfurt).

### How deploys happen

- **Cloudflare Workers Builds** deploys every push to `main`. It runs `npm run build:gated` (lint → `astro check` → build) and then `npx wrangler deploy`. A deploy usually goes live in about 2 minutes.
- `build:gated` is the **only gate**. On this private repo, branch protection is not enforced, and the GitHub Actions `ci`/`smoke` jobs report after the fact without blocking the deploy. Work through PRs and merge only when CI is green.
- No preview environments: non-production branch builds are disabled and `preview_urls` is `false`.
- A manual `npx wrangler deploy` from a laptop is an exceptional action. The next push to `main` re-deploys the head.
- `SUPABASE_URL` and `SUPABASE_KEY` are Worker **secrets**, read at runtime, not build variables. Use the publishable/anon key, never `service_role`.
- Never use `wrangler pages deploy`. This is a Workers project, and the adapter dropped Pages in v13.

### After a deploy

```bash
BASE_URL=https://runlog.rbaszko.workers.dev SMOKE_MODE=readonly npm run smoke
```

Never run the full smoke test against production. It creates `smoke-*@example.com` users in the production database, uses up the Supabase e-mail limit (built-in SMTP, about 2/hour), and fails anyway, because e-mail confirmation is on.

### Logs

```bash
npx wrangler tail runlog --format pretty    # live requests
npx wrangler tail runlog --status error     # errors/exceptions only
npx wrangler tail runlog --search "<text>"  # filter by text
```

Persistent logs and CPU time are in the dashboard (Workers & Pages → runlog → Observability) or via the `mcp.cloudflare.com/mcp` MCP server. The Free plan limits CPU to 10 ms per request (error 1102); p99 was about 3 ms at launch.

### Rollback (human approval)

```bash
npx wrangler versions list --name runlog
npx wrangler rollback <version-id>
```

A rollback takes effect in seconds but **does not revert the database**, so keep migrations expand/contract. Afterwards, fix forward on `main`, because the next push re-deploys the head and undoes the rollback.

### Secret rotation (human approval)

1. Rotate the key in Supabase (Project Settings → API).
2. Run `npx wrangler secret put SUPABASE_KEY`. It deploys a new version instantly.
3. Watch `npx wrangler tail runlog --status error` right away, and roll back if errors spike.
4. Update `.dev.vars`, and the GitHub repository secrets `SUPABASE_URL`/`SUPABASE_KEY` used by the `ci` build, if they point at the same project.

### Kill switch

Run `npx wrangler rollback` to the last good version. As a last resort, disable the workers.dev route in the dashboard (Workers & Pages → runlog → Settings → Domains & Routes).

## Smoke test

`scripts/smoke.mjs` is a dependency-free Node script that walks the whole auth flow (sign-up, sign-in, protected page, sign-out) over HTTP. In full mode it also adds a workout, sets and then replaces the target race, checks that a future workout date and a past race date are rejected, and verifies that a second runner sees neither the first runner's workout nor their target race. Run it against the dev server or the production preview after dependency upgrades:

```bash
npm run dev            # or: npm run build && npm run preview
BASE_URL=http://localhost:4321 npm run smoke
```

The full mode needs a reachable **non-production** Supabase instance (local or cloud) with email confirmation disabled.

`SMOKE_MODE=readonly` runs only the anonymous steps: the home page renders, `/dashboard` returns 404 (the starter page was removed), and `/workouts` and `/target-race` redirect to sign-in. It creates no users and sends no e-mail, so it is the only mode safe against production.

> **Note:** this script is a fast sanity check that dependency upgrades did not break the build, the Cloudflare adapter or the Supabase auth flow. It is **not** a substitute for a real test suite. Add unit tests for the readiness-score rules as they land, and wire them into `build:gated` so they gate deploys.

## CI

GitHub Actions runs two jobs on every push and PR to `main`. They are **informational**: Workers Builds deploys independently, see [How deploys happen](#how-deploys-happen).

- **ci** — lint, `astro check` and build. Configure `SUPABASE_URL` and `SUPABASE_KEY` as repository secrets for the build step.
- **smoke** — starts a local Supabase via the Supabase CLI, builds, serves the production preview on the Cloudflare runtime and runs `npm run smoke` against it. No secrets required.

## License

MIT
