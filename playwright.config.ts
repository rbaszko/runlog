import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";
import { checkWriteTarget } from "./src/lib/local-target";

// E2E na zbudowanej aplikacji (Astro + Cloudflare workerd) z LOKALNYM Supabase.
// Testy zakładają konta i zapisują dane, więc przed startem sprawdzamy, dokąd trafią zapisy — ta sama reguła co
// smoke i scenariusz (src/lib/local-target.ts). Sprawdzamy tylko .dev.vars w repo: webServer niżej sam robi build,
// który kopiuje go do dist/server/.dev.vars, więc dist/ sprzed startu jest nieaktualny.
// Lokalnie: procedura „Local full smoke…” z context/foundation/lessons.md (.dev.vars podmieniony PRZED buildem).
const verdict = checkWriteTarget({
  devVarsFiles: [{ label: ".dev.vars", content: existsSync(".dev.vars") ? readFileSync(".dev.vars", "utf8") : null }],
});
if (!verdict.ok) {
  throw new Error(
    `E2E: ${verdict.reasons.join(" ")} Testy zapisałyby dane poza lokalną bazą — ustaw lokalny Supabase (context/foundation/lessons.md, „Local full smoke…”).`,
  );
}

// Domyślny port Astro preview to 4321, ale lokalnie zajmuje go `npm run dev` człowieka (lessons.md),
// więc E2E używa 4399 (decyzja planu fazy 3). E2E_PORT nadpisuje, gdy 4399 jest zajęty.
const PORT = Number(process.env.E2E_PORT ?? 4399);
const baseURL = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "html",
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: /.*\.setup\.ts/ },
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], storageState: "playwright/.auth/user.json" },
      dependencies: ["setup"],
    },
  ],
  webServer: {
    // Produkcyjny build + preview na porcie powyżej.
    command: `npm run build && npm run preview -- --port ${PORT}`,
    url: baseURL,
    // Zawsze własny serwer z bieżącego buildu: ponowne użycie działającego preview testowałoby stary build
    // (np. sprzed celowego zepsucia) albo zbudowany z innym .dev.vars, którego bezpiecznik nie widzi.
    // Inny działający preview tego projektu = głośny błąd Astro („Another astro preview server is already running”).
    reuseExistingServer: false,
    timeout: 180_000,
    // Astro 7 przenosi preview do demona w tle, gdy wykryje agenta AI — trzymamy go na pierwszym planie.
    env: { ASTRO_PREVIEW_BACKGROUND: "1" },
  },
});
