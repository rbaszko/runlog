#!/usr/bin/env node
// PostToolUse (Write|Edit): lint only the file the agent just edited, in its own checkout.
// ESLint (no --fix: the agent fixes, its next Edit is not invalidated) + UI literal check.
// Exit 2 + stderr is the only combination Claude sees.
import { existsSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import {
  ESLINT_BIN,
  LINTED,
  UI_CHECKED,
  UI_LITERALS,
  clip,
  readPayload,
  real,
  register,
  runNodeTool,
  sameRepo,
  toplevel,
} from "./lib.mjs";

const payload = readPayload();
const input = payload.tool_input ?? {};
const filePath = input.file_path ?? input.notebook_path;
if (typeof filePath !== "string" || !filePath) process.exit(0);

const cwd = typeof payload.cwd === "string" && payload.cwd ? payload.cwd : process.cwd();
const abs = resolve(cwd, filePath);
if (!LINTED.test(abs) || !existsSync(abs)) process.exit(0);

// Checkout of the edited file, not $CLAUDE_PROJECT_DIR (stale after EnterWorktree).
// Files of other repositories (~/.claude, other projects) are skipped.
const root = toplevel(dirname(abs));
if (!root || !sameRepo(root, cwd)) process.exit(0);
register(payload.session_id, root);

const rel = relative(root, real(abs)).replaceAll("\\", "/");
const problems = [];

const eslint = runNodeTool(root, ESLINT_BIN, ["--quiet", rel], "ESLint");
if (!eslint.ok) problems.push(`ESLint reported errors in ${rel}:\n${clip(eslint.out)}`);

if (UI_CHECKED.test(rel)) {
  if (!existsSync(resolve(root, UI_LITERALS))) {
    problems.push(`UI literal check missing (${UI_LITERALS} not found in ${root}).`);
  } else {
    const ui = runNodeTool(root, UI_LITERALS, [rel], "UI literal check");
    if (!ui.ok) problems.push(`UI literals in ${rel} (use role classes, see "## UI" in CLAUDE.md):\n${clip(ui.out)}`);
  }
}

if (problems.length) {
  process.stderr.write(`${problems.join("\n\n")}\n`);
  process.exit(2);
}
process.exit(0);
