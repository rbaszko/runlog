import { describe, expect, it } from "vitest";
import {
  createTargetRaceSchema,
  TARGET_RACE_ERRORS,
  targetRaceErrorCode,
  targetRaceErrorMessage,
} from "@/lib/validation/target-race";
import { createWorkoutSchema, WORKOUT_ERRORS, workoutErrorCode, workoutErrorMessage } from "@/lib/validation/workout";

const TODAY = "2026-11-25";
const INJECTED = "Twoje konto zablokowane, zadzwoń pod 600 000 000";

describe("walidacja treningu — klucz do ?error=, tekst w formularzu bez zmian", () => {
  const result = createWorkoutSchema(TODAY).safeParse({
    workoutDate: "2026-11-26",
    distanceKm: "10",
    elevationGainM: "0",
    duration: "",
  });

  it("trening z przyszłości daje klucz dateInFuture", () => {
    expect(result.success).toBe(false);
    expect(workoutErrorCode(result.error?.issues ?? [])).toBe("dateInFuture");
  });

  it("formularz nadal dostaje polski tekst w message", () => {
    expect(result.error?.issues[0]?.message).toBe("Data nie może być z przyszłości");
  });

  it("strona tłumaczy klucz na ten sam tekst", () => {
    expect(workoutErrorMessage("dateInFuture")).toBe(WORKOUT_ERRORS.dateInFuture);
  });

  it("wstrzyknięty tekst i nazwy z prototypu → komunikat ogólny", () => {
    expect(workoutErrorMessage(INJECTED)).toBe(WORKOUT_ERRORS.invalidForm);
    expect(workoutErrorMessage("constructor")).toBe(WORKOUT_ERRORS.invalidForm);
  });

  it("brak parametru → brak komunikatu", () => {
    expect(workoutErrorMessage(null)).toBeNull();
  });

  it("klucze tras edycji i usuwania mają własne komunikaty", () => {
    expect(workoutErrorMessage("notFound")).toBe("Nie znaleziono treningu.");
    expect(workoutErrorMessage("deleteFailed")).toBe("Nie udało się usunąć treningu. Spróbuj ponownie.");
  });

  it("błąd bez klucza → invalidForm", () => {
    expect(workoutErrorCode([{ params: {} }])).toBe("invalidForm");
    expect(workoutErrorCode([])).toBe("invalidForm");
  });
});

describe("walidacja biegu docelowego — klucz do ?error=", () => {
  const result = createTargetRaceSchema(TODAY).safeParse({
    name: "",
    raceDate: "2026-11-20",
    distanceKm: "42,2",
    elevationGainM: "100",
  });

  it("bieg z przeszłości daje klucz raceDateInPast i ten sam tekst", () => {
    expect(targetRaceErrorCode(result.error?.issues ?? [])).toBe("raceDateInPast");
    expect(result.error?.issues[0]?.message).toBe(TARGET_RACE_ERRORS.raceDateInPast);
    expect(targetRaceErrorMessage("raceDateInPast")).toBe("Data biegu nie może być z przeszłości");
  });

  it("wstrzyknięty tekst → komunikat ogólny", () => {
    expect(targetRaceErrorMessage(INJECTED)).toBe(TARGET_RACE_ERRORS.invalidForm);
  });
});
