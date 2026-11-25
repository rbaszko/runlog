import { describe, expect, it } from "vitest";
import { authFormValues, isPasswordTooLong, signInSchema, signUpSchema } from "@/lib/validation/auth";

describe("signInSchema", () => {
  it("przyjmuje poprawne dane i przycina e-mail", () => {
    expect(signInSchema.safeParse({ email: " biegacz@example.com ", password: "x" }).data).toEqual({
      email: "biegacz@example.com",
      password: "x",
    });
  });

  it.each([
    ["pusty e-mail", { email: "", password: "secret123" }],
    ["zły format e-maila", { email: "biegacz", password: "secret123" }],
    ["za długi e-mail", { email: `${"a".repeat(250)}@x.pl`, password: "secret123" }],
    ["puste hasło", { email: "biegacz@example.com", password: "" }],
    ["za długie hasło", { email: "biegacz@example.com", password: "a".repeat(73) }],
    ["hasło 40 znaków, ale 80 bajtów", { email: "biegacz@example.com", password: "ą".repeat(40) }],
  ])("odrzuca: %s", (_label, input) => {
    expect(signInSchema.safeParse(input).success).toBe(false);
  });
});

describe("signUpSchema", () => {
  it("wymaga co najmniej 6 znaków hasła", () => {
    expect(signUpSchema.safeParse({ email: "biegacz@example.com", password: "12345" }).success).toBe(false);
    expect(signUpSchema.safeParse({ email: "biegacz@example.com", password: "123456" }).success).toBe(true);
  });
});

describe("isPasswordTooLong — limit bcrypt w bajtach", () => {
  it("72 bajty ASCII mieszczą się, 73 już nie", () => {
    expect(isPasswordTooLong("a".repeat(72))).toBe(false);
    expect(isPasswordTooLong("a".repeat(73))).toBe(true);
  });

  it("36 polskich liter (72 bajty) mieści się, 37 już nie", () => {
    expect(isPasswordTooLong("ą".repeat(36))).toBe(false);
    expect(isPasswordTooLong("ą".repeat(37))).toBe(true);
  });
});

describe("authFormValues", () => {
  it("brakujące pole i plik zamienia na pusty string", () => {
    const form = new FormData();
    form.append("password", new Blob(["x"]), "plik.txt");
    expect(authFormValues(form)).toEqual({ email: "", password: "" });
  });
});
