// UI literal check: views that were moved onto design tokens must not get hardcoded colours back.
// Zero dependencies on purpose. Scans GUARDED_FILES for palette classes, colour functions, hex and arbitrary px/rem values.
// Without arguments it scans every guarded file; with paths (lint-staged) it scans only the guarded ones among them.
// Tokens live in src/styles/global.css, components in src/components/ui/ — see the "## UI" section in CLAUDE.md.
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";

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
];

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|white|black";
const UTILITIES = "bg|text|border|ring|outline|from|via|to|fill|stroke|shadow|divide|placeholder";
const LITERAL = new RegExp(
  String.raw`#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(|oklch\(|-\[[0-9.]+(px|rem)\]|\b(${UTILITIES})-(${PALETTE})\b`,
  "g",
);

const toRepoPath = (path) => relative(process.cwd(), resolve(path)).replaceAll("\\", "/");
const args = process.argv.slice(2).map(toRepoPath);
const targets = args.length === 0 ? GUARDED_FILES : GUARDED_FILES.filter((file) => args.includes(file));

let hits = 0;
for (const file of targets) {
  const lines = readFileSync(file, "utf8").split("\n");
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
