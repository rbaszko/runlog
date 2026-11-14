---
starter_id: 10x-astro-starter
package_manager: npm
project_name: runlog
hints:
  language_family: js
  team_size: solo
  deployment_target: cloudflare-workers
  ci_provider: github-actions
  ci_default_flow: cloudflare-workers-builds
  bootstrapper_confidence: first-class
  path_taken: standard
  quality_override: false
  self_check_answers: null
  has_auth: true
  has_payments: false
  has_realtime: false
  has_ai: false
  has_background_jobs: false
---

## Why this stack

RunLog is a solo, after-hours web app with a 3-week MVP window whose only technology-forcing feature is e-mail/password auth with strict per-user data isolation (FR-001, FR-002, FR-011, FR-012); the core value is a deterministic readiness score computed from a small set of a runner's workouts. The 10x Astro Starter is the recommended default for a JavaScript/TypeScript web app and clears all four agent-friendly gates: TypeScript end to end, strong conventions, popular in training data, and well documented. Supabase covers auth, account deletion and PostgreSQL with row-level security, which maps directly onto the "a runner sees only their own data" guardrail, while the scoring rule fits naturally as a pure, unit-testable TypeScript module behind an Astro API route, comfortably meeting the sub-second NFR. Tailwind keeps the mobile-browser requirement cheap. Payments, realtime, AI and background jobs are out of scope per the PRD. Deployment targets Cloudflare Workers (the adapter dropped Pages support in v13), with Cloudflare Workers Builds auto-deploying on merge to main and GitHub Actions as the CI gate; scaffolding confidence is first-class, so expect occasional manual steps.
