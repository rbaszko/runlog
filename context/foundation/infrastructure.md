---
project: runlog
researched_at: 2026-11-13
recommended_platform: Cloudflare Workers (with Static Assets)
runner_up: Vercel
context_type: mvp
tech_stack:
  language: TypeScript
  framework: Astro 7 (SSR, output "server") + React 19 islands
  runtime: Cloudflare workerd (@astrojs/cloudflare v14, wrangler v4, nodejs_compat)
---

## Recommendation

**Deploy on Cloudflare Workers (with Static Assets).**

Cloudflare Workers is the only candidate that passed all five agent-friendly criteria. It is also the platform the repo is already wired for: `@astrojs/cloudflare` v14, `wrangler.jsonc` with `main` + `assets`, and `astro dev` running on workerd. Choosing it means no adapter migration. The interview answers reinforced the choice:

- the app is request/response only, which fits serverless;
- cost and DX are weighted equally, and the Free plan covers 10k–100k requests a month while DX is the best of the field;
- the developer already knows Cloudflare;
- external Supabase is fine, so co-located databases didn't count for anything.

The single-region user base (Poland) neutralises Cloudflare's edge advantage but doesn't penalise it.

> Hand-off correction: `tech-stack.md` says `deployment_target: cloudflare-pages`. `@astrojs/cloudflare` dropped Pages support in v13 and only targets Workers. The real target is **Workers**, deployed with `wrangler deploy`, not `wrangler pages deploy`.

## Platform Comparison

Research was done on 2026-11-13 from official docs, pricing pages and changelogs.

| Platform           | CLI-first | Managed/Serverless | Agent-readable docs | Stable deploy API | MCP / Integration | Total     |
| ------------------ | --------- | ------------------ | ------------------- | ----------------- | ----------------- | --------- |
| Cloudflare Workers | Pass      | Pass               | Pass                | Pass              | Pass              | **5 / 5** |
| Vercel             | Partial   | Pass               | Pass                | Pass              | Pass              | 4.5       |
| Netlify            | Partial   | Pass               | Pass                | Pass              | Pass              | 4.5       |
| Render             | Partial   | Pass               | Pass                | Pass              | Pass              | 4.5       |
| Fly.io             | Pass      | Partial            | Pass                | Pass              | Partial           | 4         |
| Railway            | Partial   | Pass               | Pass                | Partial           | Partial           | 3.5       |

No platform was dropped by a hard filter: no persistent connections are needed, and every platform runs TypeScript/Node.

**Cloudflare Workers.**

- **CLI:** `wrangler` covers the full loop: `deploy`, `versions upload --preview-alias`, `versions deploy`, `rollback` (last 100 versions), `tail` and `secret put`.
- **Docs:** `developers.cloudflare.com/llms.txt`, with a per-product `llms.txt`.
- **MCP:** the main MCP server is at `mcp.cloudflare.com/mcp`, and `docs.mcp.cloudflare.com` is also available. The older bindings/builds/observability MCP servers are **deprecated**.
- **CI:** `cloudflare/wrangler-action@v4`. Workers Builds is the git integration, with 3,000 build-minutes a month on Free.
- **Free plan:** 100k requests a day, **10 ms CPU per request**, 50 subrequests, unlimited free static asset requests, 64 MiB bundle limit. Paid is $5 a month.

**Vercel.**

- `@astrojs/vercel` 11 supports Astro 7, and Fluid compute is GA.
- **CLI (Partial):** `vercel logs --follow` is deprecated, so there is no live tail. Hobby can only roll back to the previous production deploy.
- llms.txt and `.md` pages are available.
- **MCP:** `mcp.vercel.com` has dropped its beta label, though no GA announcement was found.
- **Hobby plan:** **non-commercial only**, and the account pauses when limits are exceeded. Pro is $20 per seat.
- **Region:** functions default to `iad1` (US East), so they must be pinned to `fra1`.
- Supabase is available as a native Marketplace integration.

**Netlify.**

- Astro 7 support is GA.
- **CLI (Partial):** there is no rollback command, only the dashboard or `netlify api restoreSiteDeploy`. `netlify logs --follow` is GA.
- The official MCP server is available.
- **Pricing:** credit-based; Free gives 300 credits, and each production deploy costs 15.
- **Region:** functions default to **Ohio (`cmh`)**, and changing region needs Pro. That is a latency penalty for Polish users, so Netlify lost the tie with Render.
- **Netlify Server** (long-running processes) is **Early Access / beta**.

**Render.**

- Native Node via `@astrojs/node` in standalone mode. The default is Node 24, and Node 26 isn't documented.
- **CLI (Partial):** CLI v2.36 has deploys and logs but **no rollback command** (dashboard or API only).
- llms.txt is available.
- **MCP:** GA since 2025-08, but it can't do rollbacks.
- **Pricing:** the free web service spins down after 15 minutes, with about a 1-minute cold start. Always-on starts at $7 a month.
- The Frankfurt region has to be chosen at creation and can't be changed.
- **Workflows and Sandboxes are beta.**

**Fly.io.**

- Docker/Firecracker machines. Needs `@astrojs/node`, and `fly launch` generates a Dockerfile.
- **Rollback:** there is no rollback command; you run `fly deploy --image <ref>`. `auto_rollback` is no longer supported.
- **Pricing:** no free tier, but bills under $5 a month are waived.
- **Region:** **`waw` (Warsaw) is deprecated** (region consolidation), so `fra` would be used.
- **MCP:** `fly mcp server` is **experimental**, and Tigris is **beta**.

**Railway.**

- Railpack builds (Nixpacks is deprecated).
- **CLI (Partial):** rollback is dashboard only.
- **Config deprecation (Partial):** `railway.json`/`railway.toml` stop being read on **2026-12-01** and must migrate to `.railway/railway.ts`.
- **MCP:** cloud-agent tools are in **preview**.
- **Pricing:** Hobby costs $5 a month including $5 of usage.
- **Region:** Amsterdam.
- Its Astro guide is stale and still mentions `output: "hybrid"`.

### Shortlisted Platforms

#### 1. Cloudflare Workers (Recommended)

Cloudflare Workers is the only platform with a perfect score:

- Every operation an agent needs can be done with `wrangler`: deploy, preview, rollback, tail and secrets.
- The repo already deploys there.
- The Free plan covers the PRD's low-QPS, small-data MVP at $0.
- The developer is familiar with it.
- Dev/prod parity is unusually high, because `astro dev` runs on workerd since adapter v13.

#### 2. Vercel

Vercel is strong on every criterion and has native Supabase integration. It falls behind Cloudflare for three reasons:

- it requires an adapter swap (`@astrojs/cloudflare` → `@astrojs/vercel`) and removing the workerd-specific env patterns;
- its Hobby plan forbids commercial use;
- it has no live log tail, and rollback on Hobby is limited.

It is the best fallback if the Workers runtime proves too restrictive (Node APIs) or the 10 ms CPU limit becomes a problem.

#### 3. Render

Render offers plain long-running Node in Frankfurt, which is the most "boring" runtime, and its MCP server is GA. It falls behind on three points:

- it costs $7 a month for always-on, or about 1-minute cold starts on Free;
- rollback isn't available from the CLI;
- it needs an `@astrojs/node` migration and a check of Node 24 vs 26 support.

## Anti-Bias Cross-Check: Cloudflare Workers

### Devil's Advocate — Weaknesses

1. **The Free plan allows 10 ms CPU per request.** Astro SSR, React island rendering and `@supabase/ssr` cookie/JWT handling run in the same request. Heavier pages, such as workout history or readiness rendering, can exceed 10 ms and fail intermittently with error 1102. Network wait on Supabase doesn't count, but rendering does.
2. **workerd is not Node.** `nodejs_compat` only covers part of Node. Libraries that need native modules, full `fs`/`net` or Node-only crypto will fail at runtime, which rules out some npm packages for future features.
3. **Supabase round trips on every request.** The middleware resolves the user on each request, which means at least one network round trip to Supabase. If the Supabase project is not in an EU region, every page pays transatlantic latency, which puts pressure on the sub-second NFR.
4. **Rollback is code-only.** `wrangler rollback` doesn't revert Supabase migrations. `wrangler secret put` immediately creates and deploys a new version, so a bad secret goes live instantly.
5. **Lock-in through runtime-specific APIs.** `cloudflare:workers` env imports, `Astro.locals.cfContext` and bindings make a later move to Node hosting a real migration rather than a config change.

### Pre-Mortem — How This Could Fail

The team kept the starter's defaults and shipped. The Worker went live as `10x-astro-starter`, and CI ran a stale `pages deploy` step copied from the hand-off, so the first deploy failed. They patched it in a hurry by deploying from a laptop, and CI and production drifted apart. Previews looked safe, but every preview version shared the production Worker's secrets, so tests made from a preview URL wrote rows into the real Supabase database, against the per-user data-isolation intent. On the Free plan, the readiness page rendered workout history on the server and went over 10 ms CPU; about 2% of requests failed and nobody noticed, because no one ran `wrangler tail` or read Workers Logs. Then the free Supabase project paused after a quiet week, and the app showed blank errors on the next visit. The team blamed Cloudflare, but the real causes were unchecked assumptions: that previews were isolated, that CPU headroom was sufficient, and that the external database was always awake.

### Unknown Unknowns

- **The adapter dropped Pages in v13.** The hand-off's `cloudflare-pages` target is stale. Deploy with `wrangler deploy`, and never with `wrangler pages deploy` or `pages-action`.
- **Preview versions share the production Worker's secrets and bindings.** `wrangler versions upload --preview-alias` gives a URL but not isolation. For real isolation, deploy a separate Worker (e.g. `runlog-preview`, via a wrangler `env`) with its own Supabase project or secrets.
- **The Worker is still named `10x-astro-starter` in `wrangler.jsonc`.** The first deploy will create a Worker and workers.dev URL under the starter's name unless it is renamed to `runlog`.
- **The adapter adds a `SESSION` KV binding by default (v13+).** If Astro sessions aren't used, set `session: false` or define the KV namespace deliberately.
- **Secrets have to be set on the Worker too.** GitHub Secrets only reach the CI build; `SUPABASE_URL` and `SUPABASE_KEY` must also be set with `wrangler secret put`. Locally, they go in `.dev.vars`.
- **Two more limits:**
  - A custom domain requires the zone to use Cloudflare nameservers.
  - Version preview URLs only work on `workers.dev` and can't be tailed.

## Operational Story

- **Preview deploys:**
  - **Per-PR URL:** in CI, run `wrangler versions upload --preview-alias pr-<n>`. This gives a `pr-<n>-runlog.<subdomain>.workers.dev` URL, or you can use Workers Builds for non-production branches.
  - **They are public** unless protected with Cloudflare Access.
  - **They share production secrets.** For data isolation, use a separate `runlog-preview` Worker (wrangler `env.preview`) pointed at a non-production Supabase project.
  - **Fork PRs:** they don't get the deploy token, so no preview is created.
- **Secrets:**
  - **Runtime:** `SUPABASE_URL` and `SUPABASE_KEY` are stored as Worker secrets via `wrangler secret put` and are readable by Cloudflare account members with Workers access.
  - **CI:** the `CLOUDFLARE_API_TOKEN` (scoped to Workers Scripts:Edit on this account only) and `CLOUDFLARE_ACCOUNT_ID` go in GitHub Secrets.
  - **Local:** values go in `.dev.vars` (gitignored).
  - **Rotation:** rotate in Supabase, run `wrangler secret put` (this deploys a new version immediately), then update the GitHub secret.
- **Rollback:**
  - Find the version with `wrangler deployments list` or `wrangler versions list`, then run `wrangler rollback <version-id>`. It takes effect in seconds.
  - Caveat: Supabase migrations don't roll back with it, so write forward-compatible migrations and revert them with a new migration.
- **Approval:**
  - **A human must approve:**
    - production deploys outside the merge-to-main pipeline;
    - `wrangler rollback`;
    - `wrangler secret put` or `wrangler secret delete` on production;
    - deleting the Worker, KV or routes;
    - any Supabase migration against production;
    - deleting or pausing the Supabase project;
    - DNS/custom-domain changes.
  - **An agent may do unattended:**
    - `npm run build` / `lint`;
    - local `astro dev`;
    - preview version uploads;
    - all read-only commands, such as `wrangler deployments list`, `versions list`, `tail` and `whoami`.
- **Logs:**
  - `wrangler tail runlog --format json` streams live runtime logs; `--status error` and `--search` filter them.
  - Workers Logs are persistent, because `observability.enabled: true` is already set in `wrangler.jsonc`. Read them in the dashboard or through the Cloudflare MCP at `mcp.cloudflare.com`.
  - For CI logs, use `gh run view --log` (GitHub Actions).

## Risk Register

| Risk                                                              | Source                              | Likelihood | Impact | Mitigation                                                                                                                                                                   |
| ----------------------------------------------------------------- | ----------------------------------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SSR requests exceed the 10 ms CPU limit on Free (error 1102)      | Devil's advocate                    | M          | M      | After the first deploy, check CPU time per request in Workers Logs. If p99 is near 10 ms, upgrade to Workers Paid ($5/mo, 30 s CPU). Keep the scoring module pure and cheap. |
| Preview versions write to the production Supabase database        | Unknown unknowns                    | M          | H      | Use a separate `runlog-preview` Worker (wrangler `env.preview`) with a separate Supabase project or secrets. Don't test destructive flows on version preview URLs.           |
| CI uses the stale Pages deploy path from the hand-off             | Unknown unknowns / Research finding | H          | M      | Use `cloudflare/wrangler-action@v4` with `command: deploy` only. Correct `deployment_target` to `cloudflare-workers` in the next tech-stack revision.                        |
| Worker deployed under the starter name `10x-astro-starter`        | Unknown unknowns                    | H          | L      | Rename `name` in `wrangler.jsonc` to `runlog` before the first deploy.                                                                                                       |
| Unexpected `SESSION` KV binding from adapter defaults             | Unknown unknowns                    | M          | L      | Set `session: false` in the adapter config, or create the KV namespace explicitly if Astro sessions are used.                                                                |
| Supabase project in a non-EU region adds latency on every request | Devil's advocate                    | M          | M      | Create the Supabase project in an EU region (e.g. Frankfurt). Consider Smart Placement if Supabase calls dominate.                                                           |
| Free Supabase project pauses after inactivity                     | Pre-mortem                          | M          | H      | Upgrade Supabase before real users arrive, or add a scheduled keep-alive (Cron Trigger) during the MVP. Make the UI show a friendly error state.                             |
| An npm dependency needs Node APIs that workerd doesn't support    | Devil's advocate                    | M          | M      | Check new dependencies against `nodejs_compat` in `astro dev` (it runs on workerd). Fallback: move to Vercel (runner-up).                                                    |
| Rollback doesn't revert database migrations                       | Devil's advocate                    | M          | H      | Use expand/contract migrations only, and undo them with a new forward migration. Never couple a destructive migration with a code deploy.                                    |
| Bad secret deployed instantly by `wrangler secret put`            | Devil's advocate                    | L          | H      | Rotating secrets requires human approval; check with `wrangler tail` right after; roll back with `wrangler rollback`.                                                        |
| Deprecated Cloudflare MCP servers (bindings/builds/observability) | Research finding                    | L          | L      | Use only `mcp.cloudflare.com/mcp` and `docs.mcp.cloudflare.com`.                                                                                                             |
| Lock-in via `cloudflare:workers` APIs                             | Devil's advocate                    | L          | M      | Access env through `astro:env/server` (already the convention in `src/lib/supabase.ts`). Keep Cloudflare-specific code at the edges.                                         |

## Getting Started

These steps were checked against the pinned stack: `@astrojs/cloudflare` ^14.4, `wrangler` ^4.156, Astro ^7.4. Since adapter v13, `astro dev` runs on workerd through the Cloudflare Vite plugin, so `wrangler dev` is not needed for local development.

1. **Rename the Worker and tidy adapter defaults.**
   - In `wrangler.jsonc`, set `"name": "runlog"` and keep `compatibility_flags: ["nodejs_compat"]`.
   - In `astro.config.mjs`, decide on sessions: pass `cloudflare({ session: false })`, or define a KV namespace for the `SESSION` binding.
2. **Set up local secrets and check parity.** Put `SUPABASE_URL` and `SUPABASE_KEY` (from an EU-region Supabase project) in `.dev.vars`, then run `npm run dev`. This already executes on workerd, so runtime incompatibilities show up locally.
3. **Authenticate and set production secrets.**
   - `npx wrangler login` (interactive, human step).
   - `npx wrangler secret put SUPABASE_URL`
   - `npx wrangler secret put SUPABASE_KEY`
4. **Do the first deploy by hand, then verify.**
   - Run `npm run build && npx wrangler deploy`.
   - Open the `runlog.<subdomain>.workers.dev` URL.
   - Run `npm run smoke` with `BASE_URL` set to that URL.
   - Watch `npx wrangler tail runlog --status error`.
5. **Automate deploys on merge to main.**
   - Add `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` to GitHub Secrets.
   - Add a deploy job with `cloudflare/wrangler-action@v4` (`command: deploy`) after lint + build on `main`.
   - Optionally add `versions upload --preview-alias pr-<n>` for PRs, ideally against a separate preview Worker.

## Out of Scope

The following were not evaluated in this research:

- Docker image configuration
- CI/CD pipeline setup
- Production-scale architecture (multi-region, HA, DR)
