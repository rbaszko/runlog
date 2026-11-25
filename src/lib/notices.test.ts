import { describe, expect, it } from "vitest";
import { accountNoticeMessage, workoutNoticeMessage } from "@/lib/notices";

describe("accountNoticeMessage — komunikat po usunięciu konta tylko z białej listy", () => {
  it("brak parametru → brak komunikatu", () => {
    expect(accountNoticeMessage(null)).toBeNull();
    expect(accountNoticeMessage("")).toBeNull();
  });

  it("accountDeleted → polski komunikat", () => {
    expect(accountNoticeMessage("accountDeleted")).toBe("Konto i wszystkie dane zostały usunięte.");
  });

  it("klucze treningów, wstrzyknięty tekst i klucze prototypu → brak komunikatu", () => {
    expect(accountNoticeMessage("deleted")).toBeNull();
    expect(accountNoticeMessage("Dowolny tekst")).toBeNull();
    expect(accountNoticeMessage("toString")).toBeNull();
    expect(accountNoticeMessage("__proto__")).toBeNull();
  });
});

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
