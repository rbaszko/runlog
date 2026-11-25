<!-- IMPL-REVIEW-REPORT -->

# Implementation Review: Paginacja listy treningów

- **Plan**: context/changes/workouts-pagination/plan.md
- **Scope**: Full plan
- **Reviewed phases**: 1, 2
- **Date**: 2026-11-25
- **Verdict**: APPROVED
- **Findings**: 0 critical, 2 warnings, 2 observations

## Verdicts

| Dimension           | Verdict |
| ------------------- | ------- |
| Plan Adherence      | PASS    |
| Scope Discipline    | PASS    |
| Safety & Quality    | WARNING |
| Architecture        | PASS    |
| Pattern Consistency | PASS    |
| Success Criteria    | PASS    |

Notes: no DRIFT or MISSING items. Disclosed extras (`withPage` helper, `id` tie-breaker) are consistent with the plan's contracts. `?page=` always passes through `parsePageParam` before reaching `Location`, `href` or `action` — no open redirect or header injection. Both queries filter by `user_id` on top of RLS. `npm test` (167), `lint:ui`, `build:gated` re-run green during review; full smoke passed twice during implementation (phase 1 and 2) and was not re-run. Not findings (accepted by plan or rule-compatible): the address bar keeps an out-of-range page number (plan decision: no redirect); `parsePageParam` uses a regex allowlist instead of zod — stricter than `z.coerce.number()`, never rejects, unit-tested; route params and bodies still use zod.

## Findings

### F1 — Count and range queries race on concurrent deletes

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/workouts.ts:76-97
- **Detail**: `listWorkoutsPage` counts, clamps, then runs `range`. If workouts are deleted between the two queries (other tab, account deletion), `from` can land past the end; PostgREST answers 416 (`PGRST103`), the service throws and the list shows the generic load error instead of a shorter page. Rare, own data only.
- **Fix**: On a `PGRST103` error from the range query, return an empty page (or re-run once on the recomputed last page) instead of throwing.
- **Decision**: FIXED — count + range in a loop of at most 2 attempts; `PGRST103` on the first attempt recounts and fetches the recomputed page, any other error (or a second 416) still throws.

### F2 — `aria-disabled` on a plain `<span>` is ignored by assistive tech

- **Severity**: ⚠️ WARNING
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Safety & Quality
- **Location**: src/components/workouts/WorkoutsPagination.astro:27,39
- **Detail**: In ARIA 1.2 `aria-disabled` is not a global attribute and is unsupported on the generic role, so screen readers read the inactive „Nowsze”/„Starsze” as plain text with no „unavailable” cue.
- **Fix**: Render the inactive direction as `<a role="link" aria-disabled="true">` without `href` (keeps the label and announces it as disabled).
- **Decision**: FIXED differently — `<a>` without `href` fails `jsx-a11y/anchor-is-valid`; inactive direction is now a native `<button type="button" disabled>` with the same `buttonVariants` (its `disabled:` styles keep the look), announced as unavailable and not focusable.

### F3 — `listWorkouts` lacks the `id` tie-breaker; header comment outdated

- **Severity**: 💬 OBSERVATION
- **Impact**: 🏃 LOW — quick decision; fix is obvious and narrowly scoped
- **Dimension**: Pattern Consistency
- **Location**: src/lib/services/workouts.ts:6, 34-46
- **Detail**: `listWorkoutsPage` orders by `workout_date, created_at, id`; `listWorkouts` (used by `/target-race`) stops at `created_at`. The file header comment still names only `listWorkouts` as having the explicit `user_id` filter. No user-visible effect today (readiness does not depend on order).
- **Fix**: Update the header comment to name both list functions; optionally add the `id` tie-breaker to `listWorkouts` too.
- **Decision**: FIXED — header comment names both list functions; `listWorkouts` orders by `id` as the third key, same as `listWorkoutsPage`.

### F4 — Two round trips per list view

- **Severity**: 💬 OBSERVATION
- **Impact**: 🔎 MEDIUM — real tradeoff; pause to reason through it
- **Dimension**: Safety & Quality
- **Location**: src/lib/services/workouts.ts:63-99
- **Detail**: Every page view runs a `head` count, then the range query. Index `workouts_user_date_idx` covers filter and sort, results are 4 rows, so it is cheap at MVP scale. The plan chose this order deliberately to avoid 416.
- **Fix**: Keep as is for now; if latency matters, fetch `count: "exact"` together with the range and re-query only when the requested page is out of range.
  - Strength: Saves one round trip in the common in-range case.
  - Tradeoff: Two code paths and a 416 branch to handle — overlaps with F1.
  - Confidence: MED — not measured; Worker ↔ Supabase latency unknown.
  - Blind spot: No timing data for the current two-query path.
- **Decision**: ACCEPTED (Fix A) — two queries kept as a deliberate choice; the 416 race is handled by F1.
