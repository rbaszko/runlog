import { describe, expect, it } from "vitest";
import { createWorkoutSchema, workoutErrorCode, type WorkoutFormValues } from "@/lib/validation/workout";

// Granice pól treningu po stronie serwera (faza 2 planu testów, ryzyko #7).
// Wyrocznia: PRD FR-003 i limity produktu wpisane tu jako literały (nie importowane stałe z kodu pod testem):
// data od 2000-01-01 do dziś, dystans > 0 i ≤ 1000 km z najwyżej 2 miejscami, przewyższenie całkowite 0–30 000 m,
// czas h:mm:ss lub mm:ss, > 0 i < 100 h. Asercje na kodach z listy dozwolonych (kontrakt ?error=), nie na tekstach.
const TODAY = "2026-11-25";

const VALID: WorkoutFormValues = { workoutDate: "2026-11-20", distanceKm: "10", elevationGainM: "100", duration: "" };

function codeFor(field: keyof WorkoutFormValues, value: string) {
  const result = createWorkoutSchema(TODAY).safeParse({ ...VALID, [field]: value });
  return result.success ? null : workoutErrorCode(result.error.issues);
}

describe("createWorkoutSchema — poprawne dane wyjściowe testów", () => {
  it("bazowy trening jest przyjmowany", () => {
    expect(createWorkoutSchema(TODAY).safeParse(VALID).success).toBe(true);
  });
});

describe("createWorkoutSchema — odrzucenia z kodem", () => {
  it.each([
    ["workoutDate", "", "dateRequired"],
    ["workoutDate", "2026-02-30", "dateInvalid"],
    ["workoutDate", "25.11.2026", "dateInvalid"],
    ["workoutDate", "1999-12-31", "dateTooEarly"],
    ["workoutDate", "2026-11-26", "dateInFuture"],
    ["distanceKm", "", "distanceRequired"],
    ["distanceKm", "abc", "distanceNotNumber"],
    ["distanceKm", "10,123", "distanceTooPrecise"],
    ["distanceKm", "0", "distanceNotPositive"],
    ["distanceKm", "1000,01", "distanceTooLarge"],
    ["elevationGainM", "", "elevationRequired"],
    ["elevationGainM", "12,5", "elevationNotInteger"],
    ["elevationGainM", "-1", "elevationNotInteger"],
    ["elevationGainM", "30001", "elevationTooLarge"],
    ["duration", "abc", "durationInvalid"],
    ["duration", "0:60", "durationInvalid"],
    ["duration", "0:00", "durationNotPositive"],
    ["duration", "100:00:00", "durationTooLong"],
  ] as const)("%s = %j → %s", (field, value, code) => {
    expect(codeFor(field, value)).toBe(code);
  });

  it("ujemny dystans jest odrzucany (kod nieokreślony w PRD)", () => {
    expect(codeFor("distanceKm", "-5")).not.toBeNull();
  });
});

describe("createWorkoutSchema — wartości na granicy są przyjmowane", () => {
  it.each([
    ["workoutDate", "2000-01-01"],
    ["workoutDate", TODAY],
    ["distanceKm", "0,01"],
    ["distanceKm", "10,12"],
    ["distanceKm", "1000"],
    ["elevationGainM", "0"],
    ["elevationGainM", "30000"],
    ["duration", ""],
    ["duration", "0:01"],
    ["duration", "99:59:59"],
  ] as const)("%s = %j", (field, value) => {
    expect(codeFor(field, value)).toBeNull();
  });
});
