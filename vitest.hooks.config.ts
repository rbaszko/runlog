import { defineConfig } from "vitest/config";

// Proof for the Claude Code hooks (.claude/hooks/, .claude/settings.json): `npm run test:hooks`.
// Kept out of `npm test` / build:gated, which cover only pure modules in src/lib.
export default defineConfig({
  test: {
    include: ["scripts/__tests__/agent-hooks.test.mjs"],
    environment: "node",
    testTimeout: 30_000,
  },
});
