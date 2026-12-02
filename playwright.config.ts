import { existsSync, readFileSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// E2E na zbudowanej aplikacji (Astro + Cloudflare workerd) z LOKALNYM Supabase.
// Testy zakładają konta i zapisują dane, więc przed startem sprawdzamy, dokąd trafią zapisy:
// preview czyta .dev.vars (build kopiuje go do dist/server/.dev.vars) — musi wskazywać lokalny Supabase.
// Lokalnie: procedura „Local full smoke…” z context/foundation/lessons.md (.dev.vars podmieniony PRZED buildem).
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}

if (!existsSync(".dev.vars")) {
  throw new Error("E2E: brak .dev.vars — ustaw lokalny Supabase (context/foundation/lessons.md, „Local full smoke…”).");
}
const supabaseUrl = /^\s*SUPABASE_URL\s*=\s*["']?([^"'\s#]+)/m.exec(readFileSync(".dev.vars", "utf8"))?.[1] ?? "";
if (!LOCAL_HOSTS.has(hostOf(supabaseUrl))) {
  throw new Error(
    `E2E: .dev.vars wskazuje Supabase "${hostOf(supabaseUrl) || "(nieczytelny)"}", nie lokalny — testy zapisałyby dane poza lokalną bazą.`,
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
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
    // Astro 7 przenosi preview do demona w tle, gdy wykryje agenta AI — trzymamy go na pierwszym planie.
    env: { ASTRO_PREVIEW_BACKGROUND: "1" },
  },
});
