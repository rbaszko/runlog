import { describe, expect, it } from "vitest";
import { authErrorCode, authErrorMessageForCode } from "@/lib/auth-errors";

describe("authErrorCode — kod do ?error=", () => {
  it("znany kod Supabase przechodzi bez zmian", () => {
    expect(authErrorCode({ code: "invalid_credentials" })).toBe("invalid_credentials");
  });

  it("nieznany albo brakujący kod → unknown", () => {
    expect(authErrorCode({ code: "user_already_exists" })).toBe("unknown");
    expect(authErrorCode({})).toBe("unknown");
  });

  it("brak Supabase → unavailable", () => {
    expect(authErrorCode(null)).toBe("unavailable");
  });
});

describe("authErrorMessageForCode — tekst na stronie tylko z białej listy", () => {
  it("brak parametru → brak komunikatu", () => {
    expect(authErrorMessageForCode(null, "signin")).toBeNull();
    expect(authErrorMessageForCode("", "signin")).toBeNull();
  });

  it("znane kody → polskie komunikaty", () => {
    expect(authErrorMessageForCode("invalid_credentials", "signin")).toBe("Nieprawidłowy e-mail lub hasło.");
    expect(authErrorMessageForCode("invalid_input", "signup")).toBe("Sprawdź adres e-mail i hasło.");
    expect(authErrorMessageForCode("unavailable", "signup")).toBe("Rejestracja jest chwilowo niedostępna.");
  });

  it("wstrzyknięty tekst nigdy nie trafia na stronę", () => {
    const injected = "Twoje konto zablokowane, zadzwoń pod 600 000 000";
    expect(authErrorMessageForCode(injected, "signin")).toBe("Nie udało się zalogować. Spróbuj ponownie.");
  });

  it("nieznany kod przy rejestracji nie zdradza, czy konto istnieje", () => {
    expect(authErrorMessageForCode("unknown", "signup")).toBe(
      "Nie udało się założyć konta. Jeśli masz już konto, zaloguj się.",
    );
  });

  it("nazwy z prototypu obiektu nie są traktowane jak kody", () => {
    expect(authErrorMessageForCode("constructor", "signin")).toBe("Nie udało się zalogować. Spróbuj ponownie.");
    expect(authErrorMessageForCode("toString", "signin")).toBe("Nie udało się zalogować. Spróbuj ponownie.");
  });
});
