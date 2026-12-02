import { test as setup, expect } from "@playwright/test";
import { waitForHydration } from "./hydration";

// Ryzyko #4 (context/foundation/test-plan.md): zmiana formularzy rejestracji/logowania psuje wejście do aplikacji
// w przeglądarce, a smoke tego nie widzi (wysyła dane prosto do API). Setup przechodzi oba formularze naprawdę.
// Konto unikalne na przebieg, tylko w lokalnym Supabase (bezpiecznik w playwright.config.ts); hasło nie jest
// tajemnicą — konto istnieje wyłącznie w efemerycznej lokalnej bazie.
const authFile = "playwright/.auth/user.json";
export const E2E_PASSWORD = "E2e-Test-Passw0rd!";

setup("runner signs up and signs in through the forms", async ({ page }) => {
  const email = `e2e-${Date.now()}@test.local`;

  // Rejestracja tworzy konto — bez ponawiania: najpierw hydratacja, potem jedno wysłanie.
  await page.goto("/auth/signup");
  await waitForHydration(page);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(E2E_PASSWORD);
  await page.getByLabel("Powtórz hasło").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Załóż konto" }).click();
  await page.waitForURL("**/auth/confirm-email");
  await expect(page.getByRole("heading", { name: "Sprawdź skrzynkę e-mail" })).toBeVisible();

  // Lokalnie (bez potwierdzania e-maila) rejestracja od razu zakłada sesję, a zalogowanego middleware
  // przekierowuje z /auth/signin. Czyścimy ciasteczka, żeby logowanie przez formularz naprawdę się odbyło.
  await page.context().clearCookies();

  // Logowanie przez formularz — po nim biegacz trafia na listę treningów.
  await page.goto("/auth/signin");
  await expect(page.getByRole("heading", { level: 1, name: "Zaloguj się" })).toBeVisible();
  await waitForHydration(page);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Hasło", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Zaloguj się" }).click();
  await page.waitForURL("**/workouts");
  await expect(page.getByRole("button", { name: "Wyloguj" })).toBeVisible();

  await page.context().storageState({ path: authFile });
});
