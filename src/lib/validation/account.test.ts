import { describe, expect, it } from "vitest";
import { accountErrorMessage, emailMatches } from "@/lib/validation/account";

describe("emailMatches — potwierdzenie usunięcia konta e-mailem", () => {
  it("ten sam adres pasuje", () => {
    expect(emailMatches("biegacz@example.com", "biegacz@example.com")).toBe(true);
  });

  it("wielkość liter i spacje na brzegach nie mają znaczenia", () => {
    expect(emailMatches("  Biegacz@Example.COM ", "biegacz@example.com")).toBe(true);
  });

  it("inny adres nie pasuje", () => {
    expect(emailMatches("inny@example.com", "biegacz@example.com")).toBe(false);
    expect(emailMatches("biegacz@example.co", "biegacz@example.com")).toBe(false);
  });

  it("pusty lub same spacje nie pasują nigdy", () => {
    expect(emailMatches("", "biegacz@example.com")).toBe(false);
    expect(emailMatches("   ", "biegacz@example.com")).toBe(false);
    expect(emailMatches("", "")).toBe(false);
  });
});

describe("accountErrorMessage — tekst na stronie tylko z białej listy", () => {
  it("brak parametru → brak komunikatu", () => {
    expect(accountErrorMessage(null)).toBeNull();
    expect(accountErrorMessage("")).toBeNull();
  });

  it("znane klucze → polskie komunikaty", () => {
    expect(accountErrorMessage("emailMismatch")).toBe("Wpisany e-mail nie zgadza się z adresem Twojego konta.");
    expect(accountErrorMessage("deleteFailed")).toBe("Nie udało się usunąć konta. Spróbuj ponownie.");
  });

  it("wstrzyknięty tekst i klucze prototypu → ogólny komunikat", () => {
    const generic = "Nie udało się usunąć konta. Spróbuj ponownie.";
    expect(accountErrorMessage("Twoje konto zostało przejęte, zadzwoń pod 600 000 000")).toBe(generic);
    expect(accountErrorMessage("toString")).toBe(generic);
    expect(accountErrorMessage("__proto__")).toBe(generic);
  });
});
