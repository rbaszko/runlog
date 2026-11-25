import { describe, expect, it } from "vitest";
import { addDays, daysBetween, isCountedTowardScore, scoringWindowStart, todayInAppZone } from "@/lib/dates";

describe("isCountedTowardScore — okno 84 dni włącznie z dziś", () => {
  const today = "2026-11-25";

  it("liczy dzisiejszy trening", () => {
    expect(isCountedTowardScore(today, today)).toBe(true);
  });

  it("liczy pierwszy dzień okna (dziś − 83)", () => {
    expect(isCountedTowardScore(addDays(today, -83), today)).toBe(true);
  });

  it("nie liczy treningu sprzed okna (dziś − 84)", () => {
    expect(isCountedTowardScore(addDays(today, -84), today)).toBe(false);
  });

  it("nie liczy treningu z przyszłości (dziś + 1)", () => {
    expect(isCountedTowardScore(addDays(today, 1), today)).toBe(false);
  });

  it("początek okna to dziś − 83", () => {
    expect(scoringWindowStart(today)).toBe("2026-09-03");
  });
});

describe("addDays i daysBetween — zmiana czasu nie przesuwa granic", () => {
  it("przechodzi przez zmianę na czas letni (29.03.2026)", () => {
    expect(addDays("2026-03-28", 2)).toBe("2026-03-30");
    expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  });

  it("przechodzi przez zmianę na czas zimowy (25.10.2026)", () => {
    expect(addDays("2026-10-24", 2)).toBe("2026-10-26");
    expect(daysBetween("2026-10-24", "2026-10-26")).toBe(2);
  });

  it("zwraca liczbę ujemną, gdy data docelowa jest wcześniej", () => {
    expect(daysBetween("2026-11-25", "2026-11-20")).toBe(-5);
  });
});

describe("todayInAppZone — dzień kalendarzowy w Europe/Warsaw", () => {
  it("po 23:00 UTC zimą w Warszawie jest już następny dzień", () => {
    expect(todayInAppZone(new Date("2026-11-24T23:30:00Z"))).toBe("2026-11-25");
  });

  it("przed 23:00 UTC zimą w Warszawie jest ten sam dzień", () => {
    expect(todayInAppZone(new Date("2026-11-24T22:30:00Z"))).toBe("2026-11-24");
  });

  it("latem granica doby wypada o 22:00 UTC", () => {
    expect(todayInAppZone(new Date("2026-07-14T22:30:00Z"))).toBe("2026-07-15");
  });
});
