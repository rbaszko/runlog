// Shared helpers for the Claude Code hooks in this directory (Node, because Git Bash here has no jq).
// Signal protocol (Claude Code): exit 2 + stderr reaches the agent; exit 0 = checked and clean
// or nothing to check; any other exit only shows "hook error" to the user.
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

export const PLAIN_ENV = { ...process.env, NO_COLOR: "1", FORCE_COLOR: "0", CI: "1" };

/** Linted by ESLint (eslint.config.js: **\/*.{js,jsx,ts,tsx}, scripts/**\/*.mjs, **\/*.astro). */
export const LINTED = /\.(ts|tsx|js|jsx|mjs|astro)$/i;
/** Checked by scripts/check-ui-literals.mjs (it skips files outside its GUARDED_FILES list). */
export const UI_CHECKED = /\.(ts|tsx|astro)$/i;

/** Payload from stdin; empty or unparseable input is an empty payload, never a failure. */
export function readPayload() {
  let raw = "";
  try {
    raw = readFileSync(0, "utf8");
  } catch {
    return {};
  }
  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Real path with long Windows names (8.3 short names in TEMP break path comparisons). */
export function real(p) {
  try {
    return realpathSync.native(p);
  } catch {
    return resolve(p);
  }
}

function same(a, b) {
  const norm = (p) => (process.platform === "win32" ? real(p).toLowerCase() : real(p));
  return norm(a) === norm(b);
}

export function git(cwd, args) {
  const r = spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", env: PLAIN_ENV });
  return r.status === 0 ? r.stdout.trim() : null;
}

export function toplevel(dir) {
  const top = git(dir, ["rev-parse", "--show-toplevel"]);
  return top ? real(top) : null;
}

/** True when both directories belong to the same repository (any of its worktrees). */
export function sameRepo(a, b) {
  const ca = git(a, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  const cb = git(b, ["rev-parse", "--path-format=absolute", "--git-common-dir"]);
  return Boolean(ca && cb && same(ca, cb));
}

/** Registry of checkouts edited in this session, swept by end-of-turn.mjs. */
export function registryPath(sessionId) {
  const sid = String(sessionId ?? "").replace(/[^A-Za-z0-9_-]/g, "");
  return sid ? join(tmpdir(), "claude-hooks", `${sid}.roots`) : null;
}

export function register(sessionId, root) {
  const file = registryPath(sessionId);
  if (!file) return;
  try {
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${root}\n`);
  } catch {
    // The registry only widens the sweep; the session cwd is swept anyway.
  }
}

/**
 * Runs a repo tool with node. A tool that is not installed is a failure the agent sees,
 * never a silent pass. Returns { ok, out }.
 */
export function runNodeTool(root, relBin, args, label) {
  const bin = join(root, relBin);
  if (!existsSync(bin)) {
    return { ok: false, out: `${label} is not installed (${relBin} missing in ${root}); run npm install.` };
  }
  const r = spawnSync(process.execPath, [bin, ...args], {
    cwd: root,
    encoding: "utf8",
    env: PLAIN_ENV,
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 32 * 1024 * 1024,
  });
  if (r.error) return { ok: false, out: `${label} could not run: ${r.error.message}` };
  const out = `${r.stdout ?? ""}${r.stderr ?? ""}`.trim();
  return { ok: r.status === 0, out: out || `${label} exited with code ${r.status} and printed nothing.` };
}

/** Keeps hook messages readable for the agent. */
export function clip(text, max = 150) {
  const lines = text.split(/\r?\n/);
  return lines.length <= max ? text : `${lines.slice(0, max).join("\n")}\n… (${lines.length - max} more lines)`;
}

export const ESLINT_BIN = "node_modules/eslint/bin/eslint.js";
export const UI_LITERALS = "scripts/check-ui-literals.mjs";
export const VITEST_BIN = "node_modules/vitest/vitest.mjs";
export const ASTRO_BIN = "node_modules/astro/bin/astro.mjs";
