#!/usr/bin/env node
// Stop: before the agent finishes, sweep everything this turn changed — ESLint and UI literals
// on changed files (also files rewritten through Bash, which no per-edit hook sees), the whole
// unit suite (a few seconds) and `astro check`. One retry: when the agent is already continuing
// because of this hook (stop_hook_active), let it finish; the commit gate catches the rest.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  ASTRO_BIN,
  ESLINT_BIN,
  LINTED,
  UI_CHECKED,
  UI_LITERALS,
  VITEST_BIN,
  clip,
  git,
  readPayload,
  registryPath,
  runNodeTool,
  toplevel,
} from "./lib.mjs";

const payload = readPayload();
// loop_count covers Cursor, which imports hooks from .claude/settings.json.
if (payload.stop_hook_active === true || Number(payload.loop_count ?? 0) > 0) process.exit(0);

const cwd = typeof payload.cwd === "string" && payload.cwd ? payload.cwd : process.cwd();
const registry = registryPath(payload.session_id);

// Checkouts to sweep: the session's (payload cwd follows EnterWorktree) plus every checkout
// lint-edited-file.mjs registered for this session (sibling worktrees).
const candidates = [cwd];
if (registry) {
  try {
    candidates.push(...readFileSync(registry, "utf8").split(/\r?\n/).filter(Boolean));
  } catch {
    // No registry yet: only the session checkout.
  }
}
const roots = [
  ...new Set(
    candidates
      .filter((d) => existsSync(d))
      .map(toplevel)
      .filter(Boolean),
  ),
];
if (roots.length === 0) {
  // Not silent: the user sees why nothing was checked.
  process.stdout.write(
    JSON.stringify({ systemMessage: `end-of-turn.mjs: no git checkout at ${cwd}, nothing checked.` }),
  );
  process.exit(0);
}

const report = [];
for (const root of roots) {
  const diff = git(root, ["diff", "--name-only", "HEAD"]) ?? git(root, ["diff", "--name-only", "--cached"]) ?? "";
  const untracked = git(root, ["ls-files", "-o", "--exclude-standard"]) ?? "";
  const changed = [...new Set(`${diff}\n${untracked}`.split(/\r?\n/).filter(Boolean))];
  // Nothing changed (a Q&A turn) or only prose: nothing to check here.
  if (!changed.some((f) => !/\.md$/i.test(f))) continue;

  const existing = changed.filter((f) => existsSync(join(root, f)));
  const linted = existing.filter((f) => LINTED.test(f));
  if (linted.length) {
    const eslint = runNodeTool(root, ESLINT_BIN, ["--quiet", ...linted], "ESLint");
    if (!eslint.ok) report.push(`ESLint errors in changed files (${root}):\n${clip(eslint.out)}`);
  }
  const ui = existing.filter((f) => UI_CHECKED.test(f));
  if (ui.length) {
    const lit = runNodeTool(root, UI_LITERALS, ui, "UI literal check");
    if (!lit.ok) report.push(`UI literals in changed files (${root}):\n${clip(lit.out)}`);
  }

  const tests = runNodeTool(root, VITEST_BIN, ["run"], "Vitest");
  if (!tests.ok) report.push(`Unit tests fail (${root}, npm test):\n${clip(tests.out)}`);

  const types = runNodeTool(root, ASTRO_BIN, ["check"], "astro check");
  if (!types.ok) report.push(`Typecheck fails (${root}, astro check):\n${clip(types.out)}`);
}

if (report.length) {
  process.stderr.write(`Fix these before you finish:\n\n${report.join("\n\n")}\n`);
  process.exit(2);
}
// Green: the registered checkouts are clean, start the next turn with an empty registry.
if (registry) {
  try {
    writeFileSync(registry, "");
  } catch {
    // Nothing to reset.
  }
}
process.exit(0);
