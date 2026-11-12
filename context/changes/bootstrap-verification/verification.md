---
bootstrapped_at: 2026-11-12T16:15:13Z
starter_id: 10x-astro-starter
starter_name: "10x Astro Starter (Astro + Supabase + Cloudflare)"
project_name: runlog
language_family: js
package_manager: npm
cwd_strategy: git-clone
bootstrapper_confidence: first-class
phase_3_status: ok
audit_command: "npm audit --json"
---

## Hand-off

```yaml
starter_id: 10x-astro-starter
package_manager: npm
project_name: runlog
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-pages
  ci_provider: github-actions
  ci_default_flow: auto-deploy-on-merge
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: false
```

**Why this stack** (from hand-off): RunLog is a solo, after-hours web app with a 3-week MVP window whose only technology-forcing feature is e-mail/password auth with strict per-user data isolation (FR-001, FR-002, FR-011, FR-012); the core value is a deterministic readiness score computed from a small set of a runner's workouts. The 10x Astro Starter is the recommended default for a JavaScript/TypeScript web app and clears all four agent-friendly gates: TypeScript end to end, strong conventions, popular in training data, and well documented. Supabase covers auth, account deletion and PostgreSQL with row-level security, which maps directly onto the "a runner sees only their own data" guardrail, while the scoring rule fits naturally as a pure, unit-testable TypeScript module behind an Astro API route, comfortably meeting the sub-second NFR. Tailwind keeps the mobile-browser requirement cheap. Payments, realtime, AI and background jobs are out of scope per the PRD. Deployment uses the starter's Cloudflare Pages default, with GitHub Actions auto-deploying on merge to main; scaffolding confidence is first-class, so expect occasional manual steps.

## Pre-scaffold verification

| Signal      | Value                                                            | Severity | Notes                                                                 |
| ----------- | ---------------------------------------------------------------- | -------- | --------------------------------------------------------------------- |
| npm package | not run                                                          | —        | cmd_template starts with `git clone`; no `create-*` CLI to check      |
| GitHub repo | przeprogramowani/10x-astro-starter last pushed 2026-10-29        | fresh    | from card.docs_url; `gh` CLI not installed, read via public GitHub API |

## Scaffold log

**Resolved invocation**: `git clone https://github.com/przeprogramowani/10x-astro-starter .bootstrap-scaffold && cd .bootstrap-scaffold && npm install`
**Strategy**: git-clone
**Exit code**: 0
**Files moved**: 22 top-level entries (51 files outside `node_modules/`, plus `node_modules/`)
**Conflicts (.scaffold siblings)**: CLAUDE.md → CLAUDE.md.scaffold
**.gitignore handling**: absent in cwd (moved silently)
**.bootstrap-scaffold cleanup**: deleted (upstream `.git/` removed before move-up)

Notes:
- Node.js v26.13.1 / npm 12.2.2 at `C:\Program Files\nodejs` was not on the session PATH; it was prepended for the scaffold and audit commands only.
- npm blocked install scripts for 2 packages not covered by `allowScripts`: `esbuild@0.28.2` and `workerd@1.20261023.1` (both `postinstall: node install.js`). Review with `npm install-scripts ls` and approve with `npm install-scripts approve <pkg>` if dev/build fails.
- npm install reported 11 moderate vulnerabilities; the separate `npm audit` run below reports 14 entries (same root advisory).

## Post-scaffold audit

**Tool**: npm audit --json
**Summary**: 0 CRITICAL, 0 HIGH, 14 MODERATE, 0 LOW
**Direct vs transitive**: 0/0/6/0 direct of total 0/0/14/0

All 14 entries trace back to a single advisory in the lint toolchain (dev dependencies only — not shipped to production):

- `minimatch` >=7.0.0 <11.0.1 — GHSA-g3hv-75wg-m249, potential denial of service via globparts amplification.

#### CRITICAL findings

None.

#### HIGH findings

None.

#### MODERATE findings

| Package                                | Direct | Via                                   | Fix available                                  |
| -------------------------------------- | ------ | ------------------------------------- | ---------------------------------------------- |
| minimatch                              | no     | GHSA-g3hv-75wg-m249                   | eslint 9.39.5 (semver-major)                   |
| eslint                                 | yes    | @eslint/config-array, minimatch       | eslint 9.39.5 (semver-major)                   |
| @eslint/js                             | yes    | eslint                                | @eslint/js 9.39.5 (semver-major)               |
| @eslint/config-array                   | no     | minimatch                             | eslint 9.39.5 (semver-major)                   |
| @eslint-community/eslint-utils         | no     | eslint                                | yes                                            |
| typescript-eslint                      | yes    | @typescript-eslint/*                  | typescript-eslint 8.36.0 (semver-major)        |
| @typescript-eslint/eslint-plugin       | no     | type-utils, utils                     | typescript-eslint 8.36.0 (semver-major)        |
| @typescript-eslint/parser              | no     | typescript-estree                     | typescript-eslint 8.36.0 (semver-major)        |
| @typescript-eslint/type-utils          | no     | typescript-estree, utils              | typescript-eslint 8.36.0 (semver-major)        |
| @typescript-eslint/typescript-estree   | no     | minimatch                             | typescript-eslint 8.36.0 (semver-major)        |
| @typescript-eslint/utils               | no     | typescript-estree                     | typescript-eslint 8.36.0 (semver-major)        |
| eslint-plugin-astro                    | yes    | eslint, eslint-plugin-jsx-a11y        | eslint-plugin-astro 1.7.0 (semver-major)       |
| eslint-plugin-jsx-a11y                 | yes    | eslint                                | eslint-plugin-astro 1.7.0 (semver-major)       |
| eslint-plugin-react                    | yes    | eslint                                | yes                                            |

#### LOW / INFO findings

None.

## Hints recorded but not acted on

| Hint                    | Value                |
| ----------------------- | -------------------- |
| bootstrapper_confidence | first-class          |
| quality_override        | false                |
| path_taken              | standard             |
| self_check_answers      | null                 |
| team_size               | solo                 |
| deployment_target       | cloudflare-pages     |
| ci_provider             | github-actions       |
| ci_default_flow         | auto-deploy-on-merge |
| has_auth                | true                 |
| has_payments            | false                |
| has_realtime            | false                |
| has_ai                  | false                |
| has_background_jobs     | false                |

## Next steps

Next: a future skill will set up agent context (CLAUDE.md, AGENTS.md). For now, your project is scaffolded and verified — happy hacking.

Useful manual steps in the meantime:
- `git init` (if you have not already) to start your own repo history.
- Review any `.scaffold` siblings the conflict policy created and decide which version of each file to keep.
- Address audit findings per your project's risk tolerance — the full breakdown is in this log.
