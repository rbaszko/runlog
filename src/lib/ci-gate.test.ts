// TYMCZASOWY: celowo czerwony test sprawdzający, że ruleset blokuje merge przy czerwonym CI.
// Usuwany w następnym commicie tego samego PR.
import { expect, test } from "vitest";

test("ci gate: celowo czerwony", () => {
  expect(1).toBe(2);
});
