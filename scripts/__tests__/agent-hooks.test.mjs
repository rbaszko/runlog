// Proof for the Claude Code hooks in .claude/hooks/ (see .claude/settings.json): every case pipes a
// payload into the real script and checks the exit code and the channel. Claude Code shows the agent
// only exit 2 + stderr. Run: npm run test:hooks.
// Each test works in a throwaway git repo. ESLint, the UI literal check, Vitest and `astro check` are
// stubs that flag a marker (LINT_ERROR, UI_LITERAL, TEST_FAIL, TYPE_ERROR); git and the hooks are real.
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const REPO = resolve(import.meta.dirname, "..", "..");
const HOOKS = join(REPO, ".claude", "hooks");
const LINT = ".claude/hooks/lint-edited-file.mjs";
const STOP = ".claude/hooks/end-of-turn.mjs";

// Stub tool: fails when any scanned file contains its marker. Calls are logged outside the repo.
const stub = (name, marker, scanAll) => `
import { appendFileSync, existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
if (process.env.HOOK_STUB_LOG) appendFileSync(process.env.HOOK_STUB_LOG, "${name}\\n");
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = ${scanAll ? 'existsSync("src") ? walk("src") : []' : 'process.argv.slice(2).filter((a) => !a.startsWith("-"))'};
const bad = files.filter((f) => readFileSync(f, "utf8").includes("${marker}"));
if (bad.length) { console.log(bad.map((f) => f + ": ${name} error (${marker})").join("\\n")); process.exit(1); }
`;

const STUBS = {
  "node_modules/eslint/bin/eslint.js": stub("eslint", "LINT_ERROR", false),
  "scripts/check-ui-literals.mjs": stub("ui-literals", "UI_LITERAL", false),
  "node_modules/vitest/vitest.mjs": stub("vitest", "TEST_FAIL", true),
  "node_modules/astro/bin/astro.mjs": stub("astro", "TYPE_ERROR", true),
};

let base;
let repo;
let stubLog;
let sid;

function sh(cwd, ...args) {
  return execFileSync(
    "git",
    [
      "-C",
      cwd,
      "-c",
      "user.name=hook-test",
      "-c",
      "user.email=hook-test@example.invalid",
      "-c",
      "core.autocrlf=false",
      ...args,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
  );
}

function write(root, rel, text) {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
}

/** Throwaway repo with the real hooks and settings, stub tools, one clean committed file. */
function makeRepo(dir) {
  mkdirSync(dir, { recursive: true });
  sh(dir, "init", "-q", "-b", "main");
  cpSync(HOOKS, join(dir, ".claude", "hooks"), { recursive: true });
  cpSync(join(REPO, ".claude", "settings.json"), join(dir, ".claude", "settings.json"));
  for (const [rel, text] of Object.entries(STUBS)) write(dir, rel, text);
  write(dir, "src/lib/ok.ts", "export const ok = 1;\n");
  write(dir, "README.md", "# fixture\n");
  sh(dir, "add", "-A");
  sh(dir, "commit", "-q", "-m", "fixture");
  return dir;
}

function run(script, payload, { cwd = repo, env = {} } = {}) {
  const input = typeof payload === "string" ? payload : JSON.stringify(payload);
  const r = spawnSync(process.execPath, [join(repo, script)], {
    cwd,
    input,
    encoding: "utf8",
    env: { ...process.env, HOOK_STUB_LOG: stubLog, CLAUDE_PROJECT_DIR: repo, ...env },
  });
  return { code: r.status, stderr: r.stderr, stdout: r.stdout };
}

const edit = (file, extra = {}) => ({
  hook_event_name: "PostToolUse",
  tool_name: "Edit",
  session_id: sid,
  cwd: repo,
  tool_input: { file_path: file },
  ...extra,
});
const stop = (extra = {}) => ({
  hook_event_name: "Stop",
  session_id: sid,
  cwd: repo,
  stop_hook_active: false,
  ...extra,
});
const calls = () => (existsSync(stubLog) ? readFileSync(stubLog, "utf8").split("\n").filter(Boolean) : []);

/** Git Bash, as Claude Code uses on Windows (not the WSL bash.exe in WindowsApps). */
function bashPath() {
  if (process.platform !== "win32") return "bash";
  const gitExec = execFileSync("git", ["--exec-path"], { encoding: "utf8" }).trim();
  const gitRoot = resolve(gitExec, "..", "..", "..");
  return [join(gitRoot, "bin", "bash.exe"), join(gitRoot, "usr", "bin", "bash.exe")].find(existsSync) ?? "bash";
}

beforeEach(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), "agent-hooks-")));
  repo = makeRepo(join(base, "repo"));
  stubLog = join(base, "stub-calls.log");
  sid = `hooktest-${Date.now()}-${Math.random().toString(36).slice(2)}`;
});

afterEach(() => {
  const registry = join(tmpdir(), "claude-hooks", `${sid}.roots`);
  rmSync(registry, { force: true });
  rmSync(base, { recursive: true, force: true, maxRetries: 3 });
});

describe("lint-edited-file.mjs (PostToolUse Write|Edit)", () => {
  it("broken file: exit 2, stderr names the file and the problem", () => {
    write(repo, "src/lib/bad.ts", "export const bad = 1; // LINT_ERROR\n");
    const r = run(LINT, edit(join(repo, "src", "lib", "bad.ts")));
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("ESLint reported errors in src/lib/bad.ts");
    expect(r.stderr).toContain("LINT_ERROR");
  });

  it("UI literal in a view: exit 2 with the UI message", () => {
    write(repo, "src/components/View.tsx", 'export const V = () => <p className="UI_LITERAL" />;\n');
    const r = run(LINT, edit(join(repo, "src", "components", "View.tsx")));
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("UI literals in src/components/View.tsx");
  });

  it("clean file: exit 0, nothing on stderr, only the edited file is linted", () => {
    write(repo, "src/lib/other.ts", "export const other = 1; // LINT_ERROR\n");
    const r = run(LINT, edit(join(repo, "src", "lib", "ok.ts")));
    expect(r).toMatchObject({ code: 0, stderr: "" });
    expect(calls()).toEqual(["eslint", "ui-literals"]);
  });

  it("uncovered type, nonexistent file: exit 0 without running tools", () => {
    expect(run(LINT, edit(join(repo, "README.md"))).code).toBe(0);
    expect(run(LINT, edit(join(repo, "src", "lib", "gone.ts"))).code).toBe(0);
    expect(calls()).toEqual([]);
  });

  it.each([["{}"], ["not json"], [""], [JSON.stringify({ tool_name: "Bash", tool_input: { command: "ls" } })]])(
    "empty or path-less payload %j: exit 0",
    (payload) => {
      expect(run(LINT, payload).code).toBe(0);
    },
  );

  it("relative path resolves against payload cwd, not the process cwd", () => {
    write(repo, "src/lib/bad.ts", "LINT_ERROR\n");
    const r = run(LINT, edit("src/lib/bad.ts"), { cwd: base });
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("src/lib/bad.ts");
  });

  it("file of another repository is skipped", () => {
    const other = makeRepo(join(base, "other"));
    write(other, "src/lib/bad.ts", "LINT_ERROR\n");
    expect(run(LINT, edit(join(other, "src", "lib", "bad.ts"))).code).toBe(0);
  });

  it("CLAUDE_PROJECT_DIR pointing at another broken checkout is ignored", () => {
    const other = makeRepo(join(base, "other"));
    write(other, "src/lib/ok.ts", "LINT_ERROR\n");
    expect(run(LINT, edit(join(repo, "src", "lib", "ok.ts")), { env: { CLAUDE_PROJECT_DIR: other } }).code).toBe(0);
  });

  it("linter not installed: exit 2, never a silent pass", () => {
    rmSync(join(repo, "node_modules", "eslint"), { recursive: true });
    const r = run(LINT, edit(join(repo, "src", "lib", "ok.ts")));
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("ESLint is not installed");
  });
});

describe("end-of-turn.mjs (Stop)", () => {
  it("no changes: exit 0 without running any check", () => {
    expect(run(STOP, stop())).toMatchObject({ code: 0, stderr: "" });
    expect(calls()).toEqual([]);
  });

  it("only prose changed: exit 0 without running any check", () => {
    write(repo, "README.md", "# changed\n");
    expect(run(STOP, stop()).code).toBe(0);
    expect(calls()).toEqual([]);
  });

  it("clean change: exit 0 after lint, UI, tests and typecheck", () => {
    write(repo, "src/lib/ok.ts", "export const ok = 2;\n");
    expect(run(STOP, stop())).toMatchObject({ code: 0, stderr: "" });
    expect(calls()).toEqual(["eslint", "ui-literals", "vitest", "astro"]);
  });

  it("type error: exit 2 with the typecheck output", () => {
    write(repo, "src/lib/ok.ts", "export const ok: number = 'x'; // TYPE_ERROR\n");
    const r = run(STOP, stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Typecheck fails");
    expect(r.stderr).toContain("TYPE_ERROR");
  });

  it("failing unit test: exit 2 with the test output", () => {
    write(repo, "src/lib/ok.test.ts", "// TEST_FAIL\n");
    const r = run(STOP, stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("Unit tests fail");
  });

  it("lint error written on disk without a per-edit payload (e.g. through Bash): exit 2, names the file", () => {
    write(repo, "scripts/tool.mjs", "// LINT_ERROR\n");
    const r = run(STOP, stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("ESLint errors in changed files");
    expect(r.stderr).toContain("scripts/tool.mjs");
  });

  it("retry flag set (stop_hook_active / Cursor loop_count): exit 0 even with the error present", () => {
    write(repo, "src/lib/ok.ts", "TYPE_ERROR LINT_ERROR\n");
    expect(run(STOP, stop({ stop_hook_active: true })).code).toBe(0);
    expect(run(STOP, stop({ loop_count: 1 })).code).toBe(0);
    expect(calls()).toEqual([]);
  });

  it("empty or unparseable payload: sweeps the process cwd, clean tree passes", () => {
    expect(run(STOP, "{}").code).toBe(0);
    expect(run(STOP, "not json").code).toBe(0);
  });

  it("no git checkout at cwd: exit 0 with a systemMessage for the user", () => {
    const r = run(STOP, stop({ cwd: base }), { cwd: base });
    expect(r.code).toBe(0);
    expect(JSON.parse(r.stdout).systemMessage).toContain("nothing checked");
  });

  it("typechecker not installed: exit 2", () => {
    rmSync(join(repo, "node_modules", "astro"), { recursive: true });
    write(repo, "src/lib/ok.ts", "export const ok = 2;\n");
    const r = run(STOP, stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain("astro check is not installed");
  });

  it("CLAUDE_PROJECT_DIR pointing at another broken checkout is ignored", () => {
    const other = makeRepo(join(base, "other"));
    write(other, "src/lib/ok.ts", "TYPE_ERROR\n");
    expect(run(STOP, stop(), { env: { CLAUDE_PROJECT_DIR: other } }).code).toBe(0);
  });

  it("edit in a sibling worktree: per-edit checks it, Stop sweeps it, green turn clears the registry", () => {
    const wt = join(base, "wt");
    sh(repo, "worktree", "add", "-q", wt);
    write(wt, "src/lib/bad.ts", "LINT_ERROR\n");
    expect(run(LINT, edit(join(wt, "src", "lib", "bad.ts"))).code).toBe(2);
    const r = run(STOP, stop());
    expect(r.code).toBe(2);
    expect(r.stderr).toContain(realpathSync.native(wt));

    write(wt, "src/lib/bad.ts", "export const fixed = 1;\n");
    expect(run(STOP, stop()).code).toBe(0);
    expect(readFileSync(join(tmpdir(), "claude-hooks", `${sid}.roots`), "utf8")).toBe("");
  });
});

describe(".claude/settings.json", () => {
  const settings = JSON.parse(readFileSync(join(REPO, ".claude", "settings.json"), "utf8"));
  const commands = Object.values(settings.hooks).flatMap((groups) =>
    groups.flatMap((g) => g.hooks.map((h) => h.command)),
  );

  it("keeps permissions and registers both hooks with timeouts in seconds", () => {
    expect(settings.permissions.allow.length).toBeGreaterThan(0);
    expect(settings.hooks.PostToolUse[0].matcher).toBe("Write|Edit");
    const timeouts = Object.values(settings.hooks).flatMap((groups) =>
      groups.flatMap((g) => g.hooks.map((h) => h.timeout)),
    );
    expect(timeouts.every((t) => t > 0 && t <= 120)).toBe(true);
    expect(commands).toHaveLength(2);
  });

  it("every command reaches its script from the repo and from a worktree, with a stale CLAUDE_PROJECT_DIR", () => {
    const wt = join(base, "wt");
    sh(repo, "worktree", "add", "-q", wt);
    for (const dir of [repo, wt]) {
      for (const command of commands) {
        const r = spawnSync(bashPath(), ["-c", command], {
          cwd: dir,
          input: "{}",
          encoding: "utf8",
          env: { ...process.env, HOOK_STUB_LOG: stubLog, CLAUDE_PROJECT_DIR: join(base, "missing") },
        });
        expect({ command, dir, code: r.status, stderr: r.stderr }).toMatchObject({ code: 0, stderr: "" });
      }
    }
  });
});
