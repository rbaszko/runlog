import { describe, expect, it } from "vitest";
import { isProtectedPath, safeNextPath, withNext } from "@/lib/routes";

describe("isProtectedPath — dopasowanie po segmencie", () => {
  it.each(["/workouts", "/workouts/new", "/target-race", "/target-race/edit"])("%s jest chroniona", (path) => {
    expect(isProtectedPath(path)).toBe(true);
  });

  it.each(["/", "/workoutsX", "/target-racer", "/auth/signin", "/api/workouts", "/dev/ui"])(
    "%s nie jest chroniona",
    (path) => {
      expect(isProtectedPath(path)).toBe(false);
    },
  );
});

describe("safeNextPath — poprawne cele", () => {
  it.each([
    ["/workouts", "/workouts"],
    ["/workouts/new", "/workouts/new"],
    ["/target-race/edit", "/target-race/edit"],
    ["/workouts?x=1", "/workouts?x=1"],
    ["/target-race#sekcja", "/target-race"],
  ])("%s → %s", (raw, expected) => {
    expect(safeNextPath(raw)).toBe(expected);
  });
});

describe("safeNextPath — odrzuca próby przekierowania poza chronione strony", () => {
  it.each([
    ["adres zewnętrzny", "https://evil.example"],
    ["adres bez schematu", "//evil.example"],
    ["adres bez schematu ze ścieżką", "//evil.example/workouts"],
    ["backslash", "/\\evil.example"],
    ["backslash w środku", "/workouts\\..\\evil"],
    ["javascript:", "javascript:alert(1)"],
    ["ścieżka względna", "workouts"],
    ["segment-prefiks", "/workoutsX"],
    ["strona auth", "/auth/signout"],
    ["trasa API", "/api/workouts"],
    ["wyjście z segmentu", "/workouts/../auth/signin"],
    ["zakodowane wyjście z segmentu", "/workouts/%2e%2e/auth"],
    ["znak nowej linii", "/workouts\nLocation: https://evil.example"],
    ["tabulator", "/\t/evil.example"],
    ["pusty", ""],
    ["za długi", `/workouts?x=${"a".repeat(600)}`],
  ])("%s (%s) → null", (_label, raw) => {
    expect(safeNextPath(raw)).toBeNull();
  });

  it.each([null, undefined, 42, ["/workouts"]])("nie-string %s → null", (raw) => {
    expect(safeNextPath(raw)).toBeNull();
  });
});

describe("withNext", () => {
  it("dokleja zakodowany cel", () => {
    expect(withNext("/auth/signin", "/target-race/edit")).toBe("/auth/signin?next=%2Ftarget-race%2Fedit");
  });

  it("bez celu zwraca samą ścieżkę", () => {
    expect(withNext("/auth/signin", null)).toBe("/auth/signin");
  });
});
