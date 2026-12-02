// Ryzyko #4 (context/foundation/test-plan.md) — facet: błąd logowania z formularza dociera do biegacza.
// Szczęśliwa ścieżka (formularze rejestracji i logowania → lista treningów) jest w auth.setup.ts + seed.spec.ts.
// Wyrocznia: komunikat z listy dozwolonych (src/lib/auth-errors.ts, invalid_credentials) — kontrakt UI.
// Konto tworzone przez API dla tego testu; afterEach usuwa je także po czerwonym przebiegu (asercja na usunięciu).
import { test, expect } from "@playwright/test";
import { waitForHydration } from "./hydration";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("risk #4: sign-in form errors", () => {
  let email = "";

  test.afterEach(async ({ request, baseURL }) => {
    // Sesja z rejestracji zostaje w kontekście `request` — konto usuwa sam biegacz (jak w aplikacji).
    expect(email, "konto testowe powinno zostać założone w teście").not.toBe("");
    const deletion = await request.post("/api/account/delete", {
      form: { confirmEmail: email },
      headers: { Origin: new URL(baseURL ?? "").origin },
      maxRedirects: 0,
    });
    expect(deletion.status()).toBe(302);
    expect(deletion.headers().location).toBe("/?notice=accountDeleted");
  });

  test("wrong password on an existing account shows the allowlisted error", async ({ page, request, baseURL }) => {
    const origin = new URL(baseURL ?? "").origin;
    const candidate = `e2e-wrong-pw-${Date.now()}@test.local`;
    test.info().annotations.push({ type: "test-data", description: candidate });

    // Setup: istniejące konto (przez API, z nagłówkiem Origin jak przeglądarka — Astro checkOrigin).
    const signup = await request.post("/api/auth/signup", {
      form: { email: candidate, password: "E2e-Test-Passw0rd!" },
      headers: { Origin: origin },
      maxRedirects: 0,
    });
    expect(signup.status()).toBe(302);
    email = candidate;

    // Akcja: logowanie przez formularz poprawnym e-mailem i złym hasłem.
    await page.goto("/auth/signin");
    await waitForHydration(page);
    await page.getByLabel("E-mail").fill(email);
    await page.getByLabel("Hasło", { exact: true }).fill("Wrong-Passw0rd!");
    await page.getByRole("button", { name: "Zaloguj się" }).click();

    // Asercja: biegacz zostaje na logowaniu i widzi komunikat z listy dozwolonych.
    await page.waitForURL("**/auth/signin?error=invalid_credentials");
    await expect(page.getByRole("alert")).toHaveText("Nieprawidłowy e-mail lub hasło.");
    await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
  });
});
