# Test stack

## E2E

<!-- Written by /10x-e2e-setup. Re-run it to change this section; other skills only read it. -->

- runner: Playwright Test, @playwright/test 1.65.2
- config: playwright.config.ts
- single-spec command: npx playwright test tests/e2e/<name>.spec.ts
- full-suite command: npm run test:e2e (= npx playwright test)
- base URL: http://localhost:4399
- port: 4399 (decyzja planu fazy 3 — 4321 zajmuje lokalny `npm run dev`, lessons.md); detected default 4321 (Astro preview), override with E2E_PORT
- web server command: npm run build && npm run preview -- --port $E2E_PORT (env ASTRO_PREVIEW_BACKGROUND=1); reuseExistingServer: false (zawsze własny build)
- auth setup project: setup (tests/e2e/auth.setup.ts) — konto unikalne na przebieg, zakładane przez formularz rejestracji i logowane przez formularz logowania; bez E2E_USERNAME / E2E_PASSWORD (konto istnieje tylko w lokalnej bazie); config odmawia startu, gdy .dev.vars nie wskazuje lokalnego Supabase
- storageState: playwright/.auth/user.json (gitignored)
- seed: tests/e2e/seed.spec.ts — protects #4 (zmiana formularzy rejestracji/logowania psuje wejście do aplikacji w przeglądarce)
- browser CLI: npx -y @playwright/cli (0.1.25), command skill at .claude/skills/playwright-cli/SKILL.md
- updated: 2026-12-02
