// Seed E2E — wzorzec dla kolejnych testów (role-based locators, czekanie na stan, test nazwany od ryzyka).
// Chroni: ryzyko #4 z context/foundation/test-plan.md — sesja z logowania przez formularz (projekt setup)
// otwiera chronioną listę treningów. Test nie tworzy danych, więc nie ma czego sprzątać; nie wylogowuje się,
// bo zapisana sesja jest współdzielona z innymi testami.
import { test, expect } from "@playwright/test";

test("runner signed in through the forms sees the workouts list", async ({ page }) => {
  await page.goto("/workouts");

  await expect(page).toHaveURL(/\/workouts$/);
  await expect(page.getByRole("heading", { level: 1, name: "Treningi" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Dodaj trening" })).toBeVisible();
});
