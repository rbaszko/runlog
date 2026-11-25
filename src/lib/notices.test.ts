import { describe, expect, it } from "vitest";
import { workoutNoticeMessage } from "@/lib/notices";

describe("workoutNoticeMessage — komunikat po akcji tylko z białej listy", () => {
  it("brak parametru → brak komunikatu", () => {
    expect(workoutNoticeMessage(null)).toBeNull();
    expect(workoutNoticeMessage("")).toBeNull();
  });

  it("znane klucze → polskie komunikaty", () => {
    expect(workoutNoticeMessage("updated")).toBe("Trening zapisany.");
    expect(workoutNoticeMessage("deleted")).toBe("Trening usunięty.");
  });

  it("wstrzyknięty tekst nigdy nie trafia na stronę", () => {
    expect(workoutNoticeMessage("Dowolny tekst")).toBeNull();
  });

  it("klucze z prototypu obiektu nie są komunikatami", () => {
    expect(workoutNoticeMessage("toString")).toBeNull();
    expect(workoutNoticeMessage("__proto__")).toBeNull();
    expect(workoutNoticeMessage("constructor")).toBeNull();
  });
});
