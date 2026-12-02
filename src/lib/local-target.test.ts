import { describe, expect, it } from "vitest";
import { checkWriteTarget, isLocalUrl, supabaseUrlsIn } from "@/lib/local-target";

const LOCAL_VARS = "SUPABASE_URL=http://127.0.0.1:54321\nSUPABASE_KEY=local-anon-key\n";
const PROD_VARS = "SUPABASE_URL=https://abcdefgh.supabase.co\nSUPABASE_KEY=prod-key\n";
const repo = (content: string | null) => ({ label: ".dev.vars", content });
const dist = (content: string | null) => ({ label: "dist/server/.dev.vars", content });

describe("isLocalUrl", () => {
  it.each(["http://localhost:4399", "http://127.0.0.1:54321", "http://[::1]:4321/"])("%s jest lokalny", (url) => {
    expect(isLocalUrl(url)).toBe(true);
  });

  it.each([
    "https://runlog.rbaszko.workers.dev",
    "https://smoke.invalid",
    "https://abcdefgh.supabase.co",
    "http://localhost.evil.example",
    "localhost:4321",
    "",
    "nie-url",
  ])("%s nie jest lokalny", (url) => {
    expect(isLocalUrl(url)).toBe(false);
  });
});

describe("supabaseUrlsIn", () => {
  it("czyta wartość w cudzysłowie i bez komentarza", () => {
    expect(supabaseUrlsIn('SUPABASE_URL="http://127.0.0.1:54321" # lokalny\n')).toEqual(["http://127.0.0.1:54321"]);
  });

  it("zwraca wszystkie wpisy w kolejności", () => {
    expect(supabaseUrlsIn(LOCAL_VARS + PROD_VARS)).toEqual(["http://127.0.0.1:54321", "https://abcdefgh.supabase.co"]);
  });

  it("pomija zakomentowany wpis i podobne klucze", () => {
    expect(supabaseUrlsIn("# SUPABASE_URL=https://abcdefgh.supabase.co\nNOT_SUPABASE_URL=x\n")).toEqual([]);
  });
});

describe("checkWriteTarget — adres aplikacji", () => {
  it("lokalny BASE_URL i lokalny .dev.vars przechodzą", () => {
    expect(checkWriteTarget({ baseUrl: "http://localhost:4399", devVarsFiles: [repo(LOCAL_VARS)] })).toEqual({
      ok: true,
    });
  });

  it.each(["", "   "])("pusty BASE_URL (%j) jest odrzucany", (baseUrl) => {
    const verdict = checkWriteTarget({ baseUrl, devVarsFiles: [repo(LOCAL_VARS)] });
    expect(verdict.ok).toBe(false);
  });

  it.each(["https://runlog.rbaszko.workers.dev", "https://smoke.invalid", "nie-url"])(
    "nielokalny BASE_URL %s jest odrzucany mimo lokalnego .dev.vars",
    (baseUrl) => {
      const verdict = checkWriteTarget({ baseUrl, devVarsFiles: [repo(LOCAL_VARS)] });
      expect(verdict.ok).toBe(false);
    },
  );

  it("bez pola baseUrl sprawdzany jest tylko .dev.vars (Playwright sam ustala cel)", () => {
    expect(checkWriteTarget({ devVarsFiles: [repo(LOCAL_VARS)] })).toEqual({ ok: true });
  });
});

describe("checkWriteTarget — Supabase z .dev.vars", () => {
  it("produkcyjny Supabase jest odrzucany mimo lokalnego BASE_URL", () => {
    const verdict = checkWriteTarget({ baseUrl: "http://localhost:4321", devVarsFiles: [repo(PROD_VARS)] });
    expect(verdict).toEqual({ ok: false, reasons: [expect.stringContaining("abcdefgh.supabase.co")] });
  });

  it.each([
    ["lokalny, potem produkcyjny", LOCAL_VARS + PROD_VARS],
    ["produkcyjny, potem lokalny", PROD_VARS + LOCAL_VARS],
  ])("dwa wpisy (%s) są odrzucane", (_order, content) => {
    const verdict = checkWriteTarget({ devVarsFiles: [repo(content)] });
    expect(verdict).toEqual({ ok: false, reasons: [expect.stringContaining("2 SUPABASE_URL entries")] });
  });

  it("plik bez wpisu SUPABASE_URL jest odrzucany", () => {
    expect(checkWriteTarget({ devVarsFiles: [repo("SUPABASE_KEY=x\n")] }).ok).toBe(false);
  });

  it("brak wszystkich plików jest odrzucany", () => {
    expect(checkWriteTarget({ devVarsFiles: [repo(null), dist(null)] }).ok).toBe(false);
  });

  it("brak jednego pliku przy lokalnym drugim przechodzi", () => {
    expect(checkWriteTarget({ devVarsFiles: [repo(null), dist(LOCAL_VARS)] })).toEqual({ ok: true });
    expect(checkWriteTarget({ devVarsFiles: [repo(LOCAL_VARS), dist(null)] })).toEqual({ ok: true });
  });

  it("lokalny .dev.vars w repo, ale produkcyjny w dist/server (build sprzed podmiany) jest odrzucany", () => {
    const verdict = checkWriteTarget({
      baseUrl: "http://localhost:4399",
      devVarsFiles: [repo(LOCAL_VARS), dist(PROD_VARS)],
    });
    expect(verdict).toEqual({ ok: false, reasons: [expect.stringContaining("dist/server/.dev.vars")] });
  });

  it("zbiera wszystkie powody naraz", () => {
    const verdict = checkWriteTarget({
      baseUrl: "https://runlog.rbaszko.workers.dev",
      devVarsFiles: [repo(PROD_VARS), dist(LOCAL_VARS + PROD_VARS)],
    });
    expect(verdict.ok).toBe(false);
    expect(verdict.ok ? [] : verdict.reasons).toHaveLength(3);
  });
});
