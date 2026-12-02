// Ryzyko #1 (context/foundation/test-plan.md) — facet: trening dodany przez formularz w przeglądarce zmienia ocenę
// gotowości. Wynik z danych w bazie (85 „Gotowy”) chroni już scenariusz HTTP fazy 1 (scripts/readiness-scenario.mjs);
// tu chodzi o drogę formularz (wyspa React, natywny POST) → trasa → baza → strona oceny.
// Stan przez API (page.request — te same ciasteczka co przeglądarka), akcja pod testem przez UI.
// Własne konto na przebieg; afterEach usuwa je (kaskada czyści bieg i treningi), z asercją, także po czerwonym przebiegu.
import { test, expect, type Page } from "@playwright/test";
import { waitForHydration } from "./hydration";

test.use({ storageState: { cookies: [], origins: [] } });

// „Dziś” Europe/Warsaw wyznaczone raz; przesunięcia kalendarzowe (Date.UTC), jak w src/lib/dates.ts — zmiana czasu
// nie przesuwa dni ani tygodni oceny.
const TODAY = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" }).format(new Date());
function warsawDate(offsetDays: number): string {
  const [year, month, day] = TODAY.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + offsetDays)).toISOString().slice(0, 10);
}

async function postForm(page: Page, origin: string, path: string, form: Record<string, string>, location: string) {
  const response = await page.request.post(path, { form, headers: { Origin: origin }, maxRedirects: 0 });
  expect(response.status(), `POST ${path}`).toBe(302);
  expect(response.headers().location, `POST ${path}`).toBe(location);
}

test.describe("risk #1: readiness reflects a workout added through the form", () => {
  let email = "";

  test.afterEach(async ({ page, baseURL }) => {
    expect(email, "konto testowe powinno zostać założone w teście").not.toBe("");
    await postForm(
      page,
      new URL(baseURL ?? "").origin,
      "/api/account/delete",
      { confirmEmail: email },
      "/?notice=accountDeleted",
    );
  });

  test("adding the 4th week's workout in the form turns 'too little data' into 46 'Niegotowy'", async ({
    page,
    baseURL,
  }) => {
    const origin = new URL(baseURL ?? "").origin;
    const candidate = `e2e-readiness-${Date.now()}@test.local`;
    test.info().annotations.push({ type: "test-data", description: candidate });

    // Setup (API): biegacz, bieg płaski 100 km za 100 dni, po jednym treningu 10 km w 3 kolejnych tygodniach.
    await postForm(
      page,
      origin,
      "/api/auth/signup",
      { email: candidate, password: "E2e-Test-Passw0rd!" },
      "/auth/confirm-email",
    );
    email = candidate;
    await postForm(
      page,
      origin,
      "/api/target-race",
      {
        name: "",
        raceDate: warsawDate(100),
        distanceKm: "100",
        elevationGainM: "0",
      },
      "/target-race",
    );
    for (const daysAgo of [0, 7, 14]) {
      await postForm(
        page,
        origin,
        "/api/workouts",
        {
          workoutDate: warsawDate(-daysAgo),
          distanceKm: "10",
          elevationGainM: "0",
          duration: "",
        },
        "/workouts",
      );
    }

    // Stan wyjściowy: 3 z 4 wymaganych tygodni → komunikat zamiast wyniku (PRD: minimum 4 tygodnie z treningami).
    await page.goto("/target-race");
    await expect(page.getByText(/Za mało danych: masz treningi w 3 z 4 wymaganych tygodni/)).toBeVisible();

    // Akcja (UI): trening z 4. tygodnia (dziś − 21) przez formularz — tworzy dane, więc bez ponawiania: hydratacja, potem jedno wysłanie.
    await page.goto("/workouts/new");
    await waitForHydration(page);
    await page.getByLabel("Data").fill(warsawDate(-21));
    await page.getByLabel("Dystans (km)").fill("10");
    await page.getByLabel("Przewyższenie (m)").fill("0");
    await page.getByRole("button", { name: "Zapisz trening" }).click();
    // Zapis udany = powrót na listę treningów (błąd walidacji zostawiłby /workouts/new?error=…).
    await expect(page).toHaveURL(/\/workouts$/);

    // Asercja: ocena wyliczona ręcznie z PRD + decyzji F1 (punkty składowych zaokrąglane do 0,01 przed sumą):
    // poziom 50% (≥ 12 tyg. do startu) → progi: najdłuższy 25 km, objętość 35 km/tydz.;
    // najdłuższy 10/25 × 30 = 12,00; objętość (4 tygodnie po 10 km) 10/35 × 30 = 8,57; przewyższenie (bieg płaski) 25;
    // regularność (0 z 12 tygodni z ≥ 3 treningami) 0 → 45,57 → 46; kategoria 0–49 „Niegotowy”.
    await page.goto("/target-race");
    await expect(page.getByText(/^\s*46\s*\/100\s*$/)).toBeVisible();
    await expect(page.getByText("Niegotowy", { exact: true })).toBeVisible();
    await expect(page.getByText(/Za mało danych/)).toBeHidden();
  });
});
