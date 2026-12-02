// Ryzyko #4 (context/foundation/test-plan.md) — facet: wyspa formularza logowania działa w przeglądarce
// (hydratacja + walidacja klienta). Bez JS formularz wysłałby się natywnie i serwer odpowiedziałby
// przekierowaniem z ?error=invalid_input — tego smoke (POST prosto do API) nie odróżni.
// Wyrocznia: komunikaty walidacji z src/components/auth/SignInForm.tsx — kontrakt UI.
// Test nie tworzy danych, więc nie ma czego sprzątać.
import { test, expect } from "@playwright/test";
import { waitForHydration } from "./hydration";

test.use({ storageState: { cookies: [], origins: [] } });

test.describe("risk #4: sign-in form errors", () => {
  test("empty sign-in form is stopped in the browser with field messages", async ({ page }) => {
    await page.goto("/auth/signin");
    await waitForHydration(page);

    // Akcja: wysłanie pustego formularza.
    await page.getByRole("button", { name: "Zaloguj się" }).click();

    // Asercja: walidacja klienta zatrzymała wysyłkę — komunikaty przy polach, fokus na pierwszym błędnym polu,
    // adres bez zmian (żadnego ?error= z serwera).
    await expect(page.getByText("Podaj adres e-mail")).toBeVisible();
    await expect(page.getByText("Podaj hasło")).toBeVisible();
    await expect(page.getByLabel("E-mail")).toHaveAttribute("aria-invalid", "true");
    await expect(page.getByLabel("E-mail")).toBeFocused();
    await expect(page).toHaveURL(/\/auth\/signin$/);
  });
});
