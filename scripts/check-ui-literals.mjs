// UI literal check: views that were moved onto design tokens must not get hardcoded colours back.
// Zero dependencies on purpose. Scans GUARDED_FILES for palette classes, colour functions, hex and arbitrary values.
// Without arguments it scans every guarded file; with paths (lint-staged) it scans only the guarded ones among them.
// Tokens live in src/styles/global.css, components in src/components/ui/ — see the "## UI" section in CLAUDE.md.
import { existsSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// Paths are relative to the repo root, wherever the script is run from.
const REPO_ROOT = resolve(import.meta.dirname, "..");

// Files already cleaned onto tokens. Extend this list with every UI change that cleans another view.
const GUARDED_FILES = [
  "src/pages/workouts/new.astro",
  "src/components/workouts/WorkoutForm.tsx",
  "src/components/auth/FormField.tsx",
  "src/components/auth/PasswordToggle.tsx",
  "src/components/auth/SubmitButton.tsx",
  "src/components/auth/ServerError.tsx",
  "src/components/Topbar.astro",
  "src/pages/dev/ui.astro",
  "src/components/dev/KitchenSink.tsx",
  "src/pages/workouts/index.astro",
  "src/components/workouts/WorkoutListItem.astro",
  "src/components/workouts/WorkoutsEmptyState.astro",
  "src/components/Welcome.astro",
  "src/components/Logo.astro",
  "src/components/HomeIllustration.astro",
  "src/layouts/AuthLayout.astro",
  "src/pages/target-race/index.astro",
  "src/pages/target-race/edit.astro",
  "src/components/target-race/ReadinessCard.astro",
  "src/pages/auth/signin.astro",
  "src/pages/auth/signup.astro",
  "src/pages/auth/confirm-email.astro",
  "src/components/auth/SignInForm.tsx",
  "src/components/auth/SignUpForm.tsx",
  "src/pages/workouts/[id]/edit.astro",
  "src/components/workouts/DeleteWorkoutButton.tsx",
  "src/components/workouts/WorkoutActions.astro",
  "src/components/Notice.astro",
  "src/pages/account.astro",
  "src/components/account/DeleteAccountForm.tsx",
  "src/pages/index.astro",
  "src/components/workouts/WorkoutsPagination.astro",
  "src/components/target-race/TargetRaceForm.tsx",
  "src/layouts/Layout.astro",
  "src/components/Banner.astro",
];

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black";
const UTILITIES =
  "bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|divide|placeholder|decoration|accent|caret";
// Optional side/modifier segment between utility and colour: border-t-white, ring-offset-white, divide-x-gray-200.
const SIDE = "t|r|b|l|x|y|s|e|offset";
const LITERAL = new RegExp(
  [
    String.raw`(?<!href=["'])#[0-9a-fA-F]{3,8}\b`, // hex colour, but not an in-page anchor like href="#add"
    String.raw`\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color-mix|color)\(`, // colour functions
    String.raw`-\[[^\]\s]+\]`, // any arbitrary value: p-[13px], w-[50%], bg-[#fff], text-[color:red]
    String.raw`\b(?:${UTILITIES})(?:-(?:${SIDE}))?-(?:${PALETTE})\b`, // palette classes
  ].join("|"),
  "g",
);

const toRepoPath = (path) => relative(REPO_ROOT, resolve(path)).replaceAll("\\", "/");
const args = process.argv.slice(2).map(toRepoPath);
const targets = args.length === 0 ? GUARDED_FILES : GUARDED_FILES.filter((file) => args.includes(file));

const missing = targets.filter((file) => !existsSync(join(REPO_ROOT, file)));
if (missing.length > 0) {
  console.error(
    `Guarded file(s) not found, update GUARDED_FILES in scripts/check-ui-literals.mjs:\n  ${missing.join("\n  ")}`,
  );
  process.exit(1);
}

let hits = 0;
for (const file of targets) {
  const lines = readFileSync(join(REPO_ROOT, file), "utf8").split("\n");
  lines.forEach((line, index) => {
    for (const match of line.matchAll(LITERAL)) {
      hits++;
      console.error(`${file}:${index + 1}: ${match[0]}`);
    }
  });
}

if (hits > 0) {
  console.error(
    `\n${hits} hardcoded UI value(s). Use a token class (bg-primary, text-muted-foreground, text-link, ...) from src/styles/global.css.`,
  );
  process.exit(1);
}
console.log(`UI literal check: ${targets.length} guarded file(s) clean.`);
