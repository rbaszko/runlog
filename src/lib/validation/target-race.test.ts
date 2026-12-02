import { describe, expect, it } from "vitest";
import { createTargetRaceSchema, targetRaceErrorCode, type TargetRaceFormValues } from "@/lib/validation/target-race";

// Granice pól biegu docelowego po stronie serwera (faza 2 planu testów, ryzyko #7).
// Wyrocznia: PRD FR-008 i limity produktu wpisane tu jako literały: nazwa opcjonalna, najwyżej 100 znaków, bez znaków
// sterujących; data od dziś do 3 lat naprzód (1095 dni), dystans i przewyższenie jak w treningu.
// 2026-11-25 + 1095 dni = 2029-11-24 (2027: 365, 2028: 366, 2029: 365 → 1096 dni do 2029-11-25).
const TODAY = "2026-11-25";

const VALID: TargetRaceFormValues = { name: "", raceDate: "2027-06-01", distanceKm: "100", elevationGainM: "4000" };

function codeFor(field: keyof TargetRaceFormValues, value: string) {
  const result = createTargetRaceSchema(TODAY).safeParse({ ...VALID, [field]: value });
  return result.success ? null : targetRaceErrorCode(result.error.issues);
}

describe("createTargetRaceSchema — poprawne dane wyjściowe testów", () => {
  it("bazowy bieg jest przyjmowany", () => {
    expect(createTargetRaceSchema(TODAY).safeParse(VALID).success).toBe(true);
  });
});

describe("createTargetRaceSchema — odrzucenia z kodem", () => {
  it.each([
    ["name", "x".repeat(101), "nameTooLong"],
    ["name", "Bieg\u0000", "nameInvalidChars"],
    ["raceDate", "", "raceDateRequired"],
    ["raceDate", "2026-02-30", "raceDateInvalid"],
    ["raceDate", "2026-11-24", "raceDateInPast"],
    ["raceDate", "2029-11-25", "raceDateTooFar"],
    ["distanceKm", "", "distanceRequired"],
    ["distanceKm", "abc", "distanceNotNumber"],
    ["distanceKm", "42,195", "distanceTooPrecise"],
    ["distanceKm", "0", "distanceNotPositive"],
    ["distanceKm", "1000,01", "distanceTooLarge"],
    ["elevationGainM", "", "elevationRequired"],
    ["elevationGainM", "12,5", "elevationNotInteger"],
    ["elevationGainM", "-1", "elevationNotInteger"],
    ["elevationGainM", "30001", "elevationTooLarge"],
  ] as const)("%s = %j → %s", (field, value, code) => {
    expect(codeFor(field, value)).toBe(code);
  });
});

describe("createTargetRaceSchema — nazwa po przycięciu spacji", () => {
  // Wyrocznia: nazwa jest opcjonalna (PRD FR-008); limit 100 znaków dotyczy nazwy bez spacji na brzegach.
  function parsedName(name: string) {
    const result = createTargetRaceSchema(TODAY).safeParse({ ...VALID, name });
    return result.success ? result.data.name : `błąd: ${targetRaceErrorCode(result.error.issues)}`;
  }

  it("same spacje → brak nazwy", () => {
    expect(parsedName("   ")).toBeNull();
  });

  it("100 znaków otoczonych spacjami (102 przed przycięciem) → przyjęte, bez spacji", () => {
    expect(parsedName(` ${"x".repeat(100)} `)).toBe("x".repeat(100));
  });
});

describe("createTargetRaceSchema — wartości na granicy są przyjmowane", () => {
  it.each([
    ["name", ""],
    ["name", "x".repeat(100)],
    ["raceDate", TODAY],
    ["raceDate", "2029-11-24"],
    ["distanceKm", "0,01"],
    ["distanceKm", "1000"],
    ["elevationGainM", "0"],
    ["elevationGainM", "30000"],
  ] as const)("%s = %j", (field, value) => {
    expect(codeFor(field, value)).toBeNull();
  });
});
