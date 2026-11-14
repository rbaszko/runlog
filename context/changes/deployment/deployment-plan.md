# RunLog — Cloudflare Workers integration & deployment plan

## Context

`context/foundation/infrastructure.md` picked **Cloudflare Workers (Static Assets)** as the MVP platform. The repo is already wired to the adapter: `@astrojs/cloudflare` ^14.4, `wrangler.jsonc` with `main` + `assets`, and `nodejs_compat`. It has never been deployed, though, and several defaults are still wrong:

- the Worker name is `10x-astro-starter`;
- the adapter auto-provisions a `SESSION` KV binding;
- `tech-stack.md` says `cloudflare-pages`, which the adapter dropped in v13.

This plan takes the app to a verified production deployment.

User decisions for this plan:

- **Auto-deploy:** Cloudflare **Workers Builds** (git integration) deploys `main`. GitHub Actions stays as the CI gate only (lint, check, build, smoke) and gets **no** Cloudflare token.
- **Previews:** none for now. Non-production branch builds are disabled.
- **Sessions:** the adapter is set to `cloudflare({ session: false })`.

Legend:

- 🤖 the agent may do it unattended.
- 🧑 a human must do or approve it. This follows the approval list in infrastructure.md: production secrets, rollback, DNS, Supabase prod, and Worker deletion.
- Status markers: `[ ]` todo, `[x]` done, `[!]` blocked (add a note).

---

## Phase 0 — External accounts & prerequisites (🧑)

- [x] 🧑 Cloudflare account exists, and its workers.dev subdomain is chosen (Dashboard → Workers & Pages → subdomain). The production URL will be `runlog.rbaszko.workers.dev`.
- [x] 🧑 Create a hosted **Supabase project in an EU region** (Frankfurt, `eu-central-1`). A non-EU region adds a transatlantic round trip on every request, because `src/middleware.ts` calls `auth.getUser()` on every request.
- [x] 🧑 Note the Supabase **Project URL** and **anon/publishable key**. These are `SUPABASE_URL` and `SUPABASE_KEY`. Never use the service_role key: it bypasses RLS.
- [x] 🧑 The GitHub repo is pushed, and the user has admin rights on it (needed for the Cloudflare GitHub App install and for branch protection).
- [x] 🤖 `npx wrangler --version` reports 4.x. 🧑 `npx wrangler login` is interactive, after which 🤖 `npx wrangler whoami` should show the right account. (Verified 2026-11-14: wrangler 4.156.0, logged in.)

**Edge cases / support**

- **`wrangler login` fails on a corporate machine.** This includes a proxy or the browser callback being blocked on localhost:8976. Instead, create an API token (template "Edit Cloudflare Workers"), then run `$env:CLOUDFLARE_API_TOKEN="..."` and `$env:CLOUDFLARE_ACCOUNT_ID="..."` in PowerShell.
- **`whoami` lists several accounts.** Set `account_id` in `wrangler.jsonc` so deploys can't land in the wrong account.

## Phase 1 — Repo configuration changes (🤖) — ✅ done 2026-11-14

Files: `wrangler.jsonc`, `astro.config.mjs`, `package.json`, `context/foundation/tech-stack.md`, `scripts/smoke.mjs`.

- [x] 🤖 `wrangler.jsonc`: change `"name"` from `"10x-astro-starter"` to `"runlog"`. Keep `compatibility_flags: ["nodejs_compat"]`, the `assets` block and `observability.enabled: true`.
  - Done: added `"workers_dev": true` and `"preview_urls": false`. There are no previews, so this avoids exposing public version URLs that share production secrets.
- [x] 🤖 `astro.config.mjs`: change `adapter: cloudflare()` to `adapter: cloudflare({ session: false })`. Before relying on it, check that the option name exists in the installed v14 typings (`node_modules/@astrojs/cloudflare/dist/index.d.ts`).
  - Done via the fallback: v14 has no `session` adapter option, so Astro's top-level `session: false` is set instead. The adapter then skips the `SESSION` KV binding.
  - If it doesn't exist, the fallback is to declare an explicit `kv_namespaces` entry, or to set Astro's top-level `session` driver to a no-op.
- [x] 🤖 `package.json`: change `"name"` to `"runlog"`. This is cosmetic; `wrangler.jsonc` is what names the Worker.
- [x] 🤖 `tech-stack.md` hints: set `deployment_target: cloudflare-workers` and `ci_default_flow: cloudflare-workers-builds`, so later skills don't regenerate a Pages path.
  - Done: both hints set; the `## Why this stack` sentence now says Workers Builds deploys and GitHub Actions is the CI gate.
- [x] 🤖 `scripts/smoke.mjs`: add a `SMOKE_MODE=readonly` option that runs only the anonymous steps (`home renders`, `dashboard redirects anonymous user`). See Phase 5 for why the full smoke test must not run against production.
- [x] 🤖 Run `npm run lint`, `npx astro check` and `npm run build`. Then check that `dist/` contains no `SESSION` KV binding:
  - first in the build output log;
  - then in the generated `dist/server/wrangler.json`, or wherever the adapter writes its derived config.
  - Result 2026-11-14: `astro check` 0 errors; `build` OK; no SESSION/KV in the build log; `dist/server/wrangler.json` has `"kv_namespaces": []`, `name: runlog`, `preview_urls: false`.
  - Lint: initially failed locally on CRLF (`core.autocrlf=true`) and on `.agents/` being outside tsconfig. Fixed by adding `.gitattributes` (`* text=auto eol=lf`) and ignoring `.agents/` and `.claude/` in ESLint. `npm run lint` now passes.

## Phase 2 — Local parity check on workerd (🤖, values from 🧑) — ✅ done 2026-11-14

- [x] 🧑 Put the hosted EU project's `SUPABASE_URL` and `SUPABASE_KEY` in `.dev.vars`. The file is gitignored; check with `git check-ignore .dev.vars`.
- [x] 🤖 Run `npm run dev`. Since adapter v13 it runs on workerd, so `nodejs_compat` gaps show up here.
  - Load `/`, `/auth/signin` and `/dashboard` (should redirect).
  - Make sure the config-status banner from `src/lib/config-status.ts` is **not** shown.
- [x] 🤖 Run `npm run build && npm run preview`, then `BASE_URL=http://localhost:4321 SMOKE_MODE=readonly npm run smoke`.
  - Result 2026-11-14: dev on workerd read `.dev.vars` (publishable key); `/`, `/auth/signin`, `/auth/signup` return 200, `/dashboard` returns 302 to `/auth/signin`; no config banner; no `node:` module errors. Preview + `SMOKE_MODE=readonly` smoke: 2/2 PASS.
  - Note: `astro preview` copies `.dev.vars` into `dist/server/.dev.vars`. It is gitignored (via `dist/`) and `wrangler deploy` does not upload `.dev.vars`, but never ship `dist/` by any other route.

**Edge cases / support**

- **The banner says "Supabase nie jest skonfigurowany".** `astro:env` didn't read `.dev.vars`. Check the variable names, then restart dev, because the env is read at start.
- **A runtime error like `No such module "node:…"`.** A dependency needs a Node API that workerd doesn't support. Record it in `context/foundation/lessons.md`; the fallback platform is Vercel, as infrastructure.md says.

## Phase 3 — Supabase production configuration (🧑, external integration) — ✅ done 2026-11-14

- [x] 🧑 Supabase → Auth → URL Configuration:
  - set **Site URL** to `https://runlog.rbaszko.workers.dev`;
  - add the same origin plus `/**` to **Redirect URLs**.

  Otherwise, confirmation e-mails link to `localhost:3000`, which is what `supabase/config.toml` uses locally.

- [x] 🧑 Decide on e-mail delivery. The built-in Supabase SMTP sends only about **2 e-mails/hour per project** and returns `429 over_email_send_rate_limit` beyond that.
  - For the MVP, either configure custom SMTP (Resend, Brevo, etc.), which allows about 30/hour and is adjustable, or accept the limit for a small test group.
  - Record the choice here.
  - **Decision 2026-11-14: built-in Supabase SMTP** (~2 e-mails/hour), accepted for a small test group. Revisit (custom SMTP) before inviting real users, or if sign-ups hit `429 over_email_send_rate_limit`.
- [x] 🧑 Leave **Confirm email** ON, as the PRD expects it.
- [x] 🧑 (standing rule) Apply future `supabase/migrations/*` to production only with human approval: `npx supabase link` and then `npx supabase db push`. There are no migrations yet. Keep migrations expand/contract only, because `wrangler rollback` doesn't revert the database.

**Edge cases / support**

- **Free projects pause after about 7 days without activity.** The app then shows errors on the next visit. Before real users arrive, either upgrade, or add a keep-alive. The keep-alive is a separate change (Worker Cron Trigger) and is not part of this plan.

## Phase 4 — Production secrets & first manual deploy (🧑 approves) — ✅ done 2026-11-14

- [x] 🧑 Run `npx wrangler secret put SUPABASE_URL` and then `npx wrangler secret put SUPABASE_KEY`.
  - If the Worker doesn't exist yet, wrangler creates it with a placeholder version; that is expected.
  - Each `secret put` **immediately deploys a new version**.
- [x] 🧑 First deploy from the laptop, to prove the path before automating it: `npm run build && npx wrangler deploy`.
- [x] 🤖 Check that `npx wrangler deployments list --name runlog` shows one active deployment, and that `npx wrangler secret list --name runlog` lists both names.
- [x] 🤖 Open `https://runlog.rbaszko.workers.dev`: the home page renders with no config banner, and `/dashboard` redirects to `/auth/signin`.
  - Result 2026-11-14: the workers.dev subdomain `rbaszko` was registered during this phase (wrangler prompt), not in Phase 0. `secret list` shows `SUPABASE_URL` and `SUPABASE_KEY`. Deployments: 2× "Secret Change", then the code deploy `2d5ed417` at 100%. `/` returns 200 with no config banner; `/dashboard` returns 302 to `/auth/signin`.
  - Cosmetic follow-up: the page `<title>` is still "10x Astro Starter".

**Edge cases / support**

- **A "Worker not found" error during `secret put`.** Answer "yes" to create it, or run `wrangler deploy` once first and set the secrets afterwards.
- **A stale `10x-astro-starter` Worker already exists** from an earlier experiment. Leave it alone, then 🧑 delete it from the dashboard after `runlog` is verified. Deleting a Worker needs human approval.
- **The page shows the config banner in production.** The secrets are missing, or were set on a different Worker name; compare `wrangler secret list --name runlog`. `astro:env` secrets are read at **runtime** from Worker env, not baked in at build time.

## Phase 5 — Verify production (🤖 read-only) — ✅ done 2026-11-14

- [x] 🤖 Run `BASE_URL=https://runlog.rbaszko.workers.dev SMOKE_MODE=readonly npm run smoke`. (2026-11-14: 2/2 PASS.)
- [x] 🧑 Test the auth flow by hand with a **real** inbox: sign up → confirmation e-mail → link lands on workers.dev (this proves Phase 3) → sign in → dashboard → sign out.
  - **Do not** run the full smoke test against production. It would create `smoke-*@example.com` users in the production database, use up the e-mail rate limit with bounced mail, and fail at "signin accepts correct password", because hosted Supabase requires confirmation.
- [x] 🤖 Run `npx wrangler tail runlog --status error` while the manual test runs: there should be no exceptions. (2026-11-14: manual sign-up → confirm → sign-in → dashboard → sign-out passed; the confirm link pointed to workers.dev; tail stayed quiet, 0 error events.)
- [x] 🤖 Check CPU time per request in Workers Logs (dashboard → runlog → Observability). If p99 is close to **10 ms** (the Free-plan limit; error 1102), flag it for 🧑 to decide on Workers Paid ($5/month). (2026-11-14: p99 ≈ 3 ms, read from the dashboard; the Free plan is enough.)

## Phase 6 — Auto-deploy on `main` via Workers Builds (🧑 dashboard, external integration)

- [ ] 🧑 Dashboard → Workers & Pages → `runlog` → Settings → Builds → **Connect** the GitHub repo. This installs the Cloudflare GitHub App, which should be scoped to this repo only.
- [ ] 🧑 Build settings:
  - Production branch: `main`.
  - Build command: `npm run build:gated` (lint → astro check → build). A failure aborts before deploy; see the gate decision below.
  - Deploy command: `npx wrangler deploy`, the default.
  - Root directory: `/`.
  - **Non-production branch builds: disabled**, since there are no previews.
- [ ] 🧑 Build variables: set `NODE_VERSION=26.13.0` to match `.nvmrc`. Check the build image's supported Node versions (Workers Builds → build image docs). If 26 isn't offered, use the newest available version, and record the dev/build mismatch in `lessons.md`.
  - Finding 2026-11-14 (Cloudflare build-image docs, updated Oct 29, 2026): the image preinstalls Node 22.23.4 and 24.22.1 (default 24) and reads `.nvmrc`; Node 26 is not mentioned. Plan: connect without `NODE_VERSION` first; if Node install fails, set `NODE_VERSION=24` and record the mismatch in `lessons.md`.
  - Supabase values are **not** needed as build variables: `astro:env` secrets are `optional` and read at runtime.
- [!] 🧑 GitHub branch protection on `main`: **not available.** Decision 2026-11-14: rulesets are not enforced on a private repo on a free personal account. The user does not want to deploy from GitHub Actions or to change the GitHub plan. Replaced by the in-build gate (`build:gated`), see below.
- [x] 🤖 In-build gate instead of branch protection: `package.json` gets `build:gated` = `npm run lint && astro check && astro build`, used as the Workers Builds build command. Lint, type or build errors stop the deploy.
  - Residual risk, accepted: the full `smoke` (local Supabase) does not gate the deploy. It still runs in GitHub Actions, but only as information after the fact. Mitigation: work through PRs and wait for green CI before merging (convention only), run the readonly smoke after each deploy, and use `wrangler rollback` if something breaks.
- [ ] 🤖 Make a trivial PR (for example, a README tweak) and merge it. Then confirm:
  - the build appears in the dashboard Builds tab, and in the commit's GitHub check;
  - a new version is listed by `npx wrangler deployments list --name runlog`;
  - the Phase 5 read-only smoke passes against production.

**Edge cases / support**

- **The build fails with a name mismatch.** Workers Builds requires `name` in `wrangler.jsonc` to equal the connected Worker's name (`runlog`). Phase 1 must be merged before connecting.
- **`npm ci` fails in the Builds image.** This can be a lockfile/Node mismatch, or the `prepare: husky` script. Husky 9 exits safely when hooks can't be installed. If it still fails, set the build variable `HUSKY=0`.
- **The build passes, but the deploy fails with an auth error.** Builds uses an auto-generated API token. Regenerate it in Settings → Builds → API token.
- **Builds and laptop deploys drift apart.** After Phase 6, production deploys go through `main` only. A manual `wrangler deploy` is an exceptional 🧑 action, and the next merge reconciles state.
- **Fallback if Workers Builds proves unreliable:** add a `deploy` job to `ci.yml` using `cloudflare/wrangler-action` with `command: deploy`, `needs: [ci, smoke]`, and only `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ACCOUNT_ID` secrets. Disconnect Builds first, to avoid double deploys.

## Phase 7 — Operations runbook (document; 🧑 for prod-changing steps)

- [ ] 🤖 Add a short "Deployment & operations" section to `README.md`. It covers:
  - **Logs:** `npx wrangler tail runlog --format pretty`, `--status error`, and `--search <text>`. Persistent logs are in the dashboard (Observability) or via the `mcp.cloudflare.com/mcp` MCP server.
  - **Rollback (🧑):** `npx wrangler versions list --name runlog`, then `npx wrangler rollback <version-id>`. It takes effect in seconds, but doesn't revert the database. Fix forward afterwards, because the next merge to `main` re-deploys the head.
  - **Secret rotation (🧑):** rotate the key in Supabase, then `wrangler secret put`, which goes live instantly. Watch `wrangler tail` immediately, and roll back if errors spike. Update `.dev.vars` and the GitHub CI secrets (`SUPABASE_URL`/`SUPABASE_KEY`, used by the `ci` build) if they point at the same project.
  - **Kill switch:** `wrangler rollback` to the last good version. Disabling the workers.dev route in the dashboard is a last resort.
- [ ] 🤖 Add the lessons to `context/foundation/lessons.md`:
  - "never `wrangler pages deploy`";
  - "never run full smoke against prod";
  - "Workers Builds deploys on every push to main; branch protection is the gate".

## Out of scope (deliberately deferred)

- Preview environments, i.e. a `runlog-preview` Worker with its own Supabase project.
- Custom domain. That requires moving the zone to Cloudflare nameservers; DNS changes need 🧑.
- Supabase keep-alive Cron Trigger.
- Workers Paid upgrade, unless the Phase 5 CPU check demands it.

## Verification (end-to-end)

1. `npm run lint && npx astro check && npm run build` pass, and the build output has no `SESSION` KV.
2. `wrangler whoami`, `wrangler deployments list --name runlog` and `wrangler secret list --name runlog` all return the expected values.
3. The read-only smoke test passes against `https://runlog.rbaszko.workers.dev`.
4. The manual sign-up → confirm → sign-in → dashboard → sign-out flow passes with a real inbox, and the confirm link points to workers.dev.
5. A merge to `main` triggers a Workers Build, and a new version goes live without any GitHub-side deploy step.
6. `wrangler tail runlog --status error` stays quiet during steps 3–5, and CPU p99 is under 10 ms.
