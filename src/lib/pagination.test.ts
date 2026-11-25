import { describe, expect, it } from "vitest";
import { WORKOUTS_PAGE_SIZE, clampPage, pageCount, parsePageParam, withPage, workoutsListPath } from "@/lib/pagination";

describe("parsePageParam — numer strony tylko z poprawnego zapisu", () => {
  it.each([
    ["1", 1],
    ["2", 2],
    ["37", 37],
    ["999999", 999999],
  ])("%s → %i", (raw, expected) => {
    expect(parsePageParam(raw)).toBe(expected);
  });

  it.each([
    ["brak parametru", null],
    ["pusty", ""],
    ["zero", "0"],
    ["ujemny", "-1"],
    ["ułamek", "1.5"],
    ["litery", "abc"],
    ["cyfry z literami", "2abc"],
    ["zero wiodące", "02"],
    ["spacja", " 2"],
    ["notacja wykładnicza", "1e3"],
    ["za długi", "1234567"],
  ])("%s → 1", (_label, raw) => {
    expect(parsePageParam(raw)).toBe(1);
  });
});

describe("pageCount — liczba stron", () => {
  it.each([
    [0, 1],
    [1, 1],
    [4, 1],
    [5, 2],
    [8, 2],
    [9, 3],
  ])("%i treningów po 4 → %i stron", (total, expected) => {
    expect(pageCount(total, 4)).toBe(expected);
  });

  it("rozmiar strony listy treningów to 4", () => {
    expect(WORKOUTS_PAGE_SIZE).toBe(4);
  });
});

describe("clampPage — numer strony w zakresie", () => {
  it("strona w zakresie bez zmian", () => {
    expect(clampPage(2, 3)).toBe(2);
  });

  it("numer ponad zakres → ostatnia strona", () => {
    expect(clampPage(99, 3)).toBe(3);
  });

  it("numer poniżej zakresu → 1", () => {
    expect(clampPage(0, 3)).toBe(1);
    expect(clampPage(-5, 3)).toBe(1);
  });

  it("pusta lista (0 stron) → 1", () => {
    expect(clampPage(4, 0)).toBe(1);
  });
});

describe("withPage — numer strony w adresie akcji", () => {
  it("strona 1 bez parametru", () => {
    expect(withPage("/api/workouts/abc", 1)).toBe("/api/workouts/abc");
  });

  it("strona > 1 jako pierwszy albo kolejny parametr", () => {
    expect(withPage("/api/workouts/abc/delete", 3)).toBe("/api/workouts/abc/delete?page=3");
    expect(withPage("/workouts/abc/edit?error=dateInFuture", 2)).toBe("/workouts/abc/edit?error=dateInFuture&page=2");
  });
});

describe("workoutsListPath — adres listy na stronie", () => {
  it("strona 1 bez parametru page", () => {
    expect(workoutsListPath(1)).toBe("/workouts");
    expect(workoutsListPath(1, { notice: "updated" })).toBe("/workouts?notice=updated");
    expect(workoutsListPath(1, { error: "notFound" })).toBe("/workouts?error=notFound");
  });

  it("strona > 1 z parametrem page przed notice/error", () => {
    expect(workoutsListPath(2)).toBe("/workouts?page=2");
    expect(workoutsListPath(3, { notice: "deleted" })).toBe("/workouts?page=3&notice=deleted");
    expect(workoutsListPath(3, { error: "deleteFailed" })).toBe("/workouts?page=3&error=deleteFailed");
  });
});
