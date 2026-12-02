import { describe, expect, it } from "vitest";
import { addDays } from "@/lib/dates";
import { computeReadiness, expectedLevel, readinessCategory } from "@/lib/readiness";
import type { Readiness, TargetRace, Workout } from "@/types";

const TODAY = "2026-11-25";

let nextId = 0;
function run(daysAgo: number, distanceKm: number, elevationGainM = 0): Workout {
  nextId += 1;
  return {
    id: `w${nextId}`,
    workoutDate: addDays(TODAY, -daysAgo),
    distanceKm,
    elevationGainM,
    durationSeconds: null,
    createdAt: "2026-11-25T08:00:00Z",
  };
}

/** Trening w bloku `week` (0 = ostatnie 7 dni), dzień `day` 0–6 wewnątrz bloku. */
function inWeek(week: number, day: number, distanceKm: number, elevationPerKm = 0): Workout {
  return run(week * 7 + day, distanceKm, distanceKm * elevationPerKm);
}

function race(overrides: Partial<TargetRace> = {}): TargetRace {
  return {
    id: "r1",
    name: "Bieg testowy",
    raceDate: addDays(TODAY, 49),
    distanceKm: 100,
    elevationGainM: 4000,
    createdAt: "2026-11-01T00:00:00Z",
    updatedAt: "2026-11-01T00:00:00Z",
    ...overrides,
  };
}

function scored(readiness: Readiness) {
  if (readiness.kind !== "score") throw new Error(`expected score, got ${readiness.kind}`);
  return readiness;
}

/**
 * Przykład referencyjny z PRD: bieg 100 km / 4000 m, ocena 7 tygodni przed startem, najdłuższy trening 30 km,
 * średnia 4 najmocniejszych tygodni 45 km, 20 m/km przewyższenia, 8 z 12 tygodni z co najmniej 3 treningami.
 */
function referenceWorkouts(): Workout[] {
  const workouts: Workout[] = [inWeek(0, 0, 30, 20), inWeek(0, 1, 10, 20), inWeek(0, 2, 5, 20)];
  for (const week of [1, 2, 3])
    workouts.push(inWeek(week, 0, 15, 20), inWeek(week, 1, 15, 20), inWeek(week, 2, 15, 20));
  for (const week of [4, 5, 6, 7])
    workouts.push(inWeek(week, 0, 10, 20), inWeek(week, 1, 10, 20), inWeek(week, 2, 10, 20));
  for (const week of [8, 9, 10, 11]) workouts.push(inWeek(week, 0, 10, 20));
  return workouts;
}

describe("computeReadiness — przykład referencyjny z PRD", () => {
  const result = scored(computeReadiness(referenceWorkouts(), race(), TODAY));

  it("daje 85 punktów i kategorię „Gotowy”", () => {
    expect(result.score).toBe(85);
    expect(result.category).toBe("Gotowy");
  });

  it("liczy oczekiwany poziom 75% (7 tygodni do startu)", () => {
    expect(result.expectedLevel).toBe(0.75);
  });

  it("odtwarza wartości składowych z tabeli PRD", () => {
    const byKey = Object.fromEntries(result.components.map((c) => [c.key, c]));
    expect(byKey.longestRun.actual).toBe(30);
    expect(byKey.longestRun.threshold).toBe(37.5);
    expect(byKey.longestRun.points).toBeCloseTo(24, 5);
    expect(byKey.weeklyVolume.actual).toBe(45);
    expect(byKey.weeklyVolume.threshold).toBeCloseTo(52.5, 5);
    expect(byKey.weeklyVolume.points).toBeCloseTo(25.71, 2);
    expect(byKey.elevation.actual).toBeCloseTo(20, 5);
    expect(byKey.elevation.threshold).toBeCloseTo(22.5, 5);
    expect(byKey.elevation.points).toBeCloseTo(22.22, 2);
    expect(byKey.regularity.actual).toBeCloseTo(66.67, 2);
    expect(byKey.regularity.threshold).toBe(75);
    expect(byKey.regularity.points).toBeCloseTo(13.33, 2);
  });

  it("wszystkie cztery składowe są brakami", () => {
    expect(result.strengths).toEqual([]);
    expect(result.gaps).toEqual(["longestRun", "weeklyVolume", "elevation", "regularity"]);
  });
});

describe("computeReadiness — powtarzalność i okno", () => {
  it("te same dane dają ten sam wynik niezależnie od kolejności treningów", () => {
    const workouts = referenceWorkouts();
    const first = computeReadiness(workouts, race(), TODAY);
    const second = computeReadiness([...workouts].reverse(), race(), TODAY);
    expect(second).toEqual(first);
  });

  it("trening sprzed okna (dziś − 84) nie zmienia wyniku", () => {
    const base = computeReadiness(referenceWorkouts(), race(), TODAY);
    const withOld = computeReadiness([...referenceWorkouts(), run(84, 80, 5000)], race(), TODAY);
    expect(withOld).toEqual(base);
  });

  it("trening z pierwszego dnia okna (dziś − 83) zmienia wynik", () => {
    const base = scored(computeReadiness(referenceWorkouts(), race(), TODAY));
    const withEdge = scored(computeReadiness([...referenceWorkouts(), run(83, 40)], race(), TODAY));
    expect(withEdge.components[0].actual).toBe(40);
    expect(withEdge.score).toBeGreaterThan(base.score);
  });
});

describe("computeReadiness — granica progu", () => {
  it("wartość równa progowi to mocna strona mimo błędu zmiennoprzecinkowego (bieg 50 km za 34 dni)", () => {
    // Bez zaokrąglenia próg objętości wynosi 30.000000000000004, a 30 km/tydz. trafiałoby do braków.
    const workouts = [0, 1, 2, 3].map((week) => inWeek(week, 0, 30));
    const result = scored(
      computeReadiness(workouts, race({ distanceKm: 50, elevationGainM: 0, raceDate: addDays(TODAY, 34) }), TODAY),
    );
    const volume = result.components.find((c) => c.key === "weeklyVolume");
    expect(volume?.threshold).toBe(30);
    expect(volume?.ratio).toBe(1);
    expect(result.strengths).toContain("weeklyVolume");
  });

  it("trening z jutrzejszą datą nie wpływa na ocenę", () => {
    const base = computeReadiness(referenceWorkouts(), race(), TODAY);
    const withFuture = computeReadiness([...referenceWorkouts(), run(-1, 90, 3000)], race(), TODAY);
    expect(withFuture).toEqual(base);
  });
});

describe("computeReadiness — stany bez wyniku", () => {
  it("bez biegu docelowego zwraca no-race", () => {
    expect(computeReadiness(referenceWorkouts(), null, TODAY)).toEqual({ kind: "no-race" });
  });

  it("brak biegu ma pierwszeństwo przed brakiem danych", () => {
    expect(computeReadiness([], null, TODAY)).toEqual({ kind: "no-race" });
  });

  it("bieg z wczorajszą datą zwraca race-passed", () => {
    expect(computeReadiness(referenceWorkouts(), race({ raceDate: addDays(TODAY, -1) }), TODAY)).toEqual({
      kind: "race-passed",
    });
  });

  it("bieg dziś daje wynik z poziomem 100%", () => {
    const result = scored(computeReadiness(referenceWorkouts(), race({ raceDate: TODAY }), TODAY));
    expect(result.expectedLevel).toBe(1);
  });

  it("treningi z 3 tygodni okna to za mało danych", () => {
    const workouts = [inWeek(0, 0, 10), inWeek(1, 0, 10), inWeek(5, 0, 10), inWeek(5, 1, 10)];
    expect(computeReadiness(workouts, race(), TODAY)).toEqual({
      kind: "insufficient-data",
      weeksWithWorkouts: 3,
      requiredWeeks: 4,
    });
  });

  it("treningi z 4 tygodni okna wystarczają do wyniku", () => {
    const workouts = [inWeek(0, 0, 10), inWeek(1, 0, 10), inWeek(5, 0, 10), inWeek(11, 6, 10)];
    expect(computeReadiness(workouts, race(), TODAY).kind).toBe("score");
  });

  it("wiele treningów w jednym tygodniu to wciąż jeden tydzień danych", () => {
    const workouts = [0, 1, 2, 3, 4, 5].map((day) => inWeek(5, day, 10));
    expect(computeReadiness(workouts, race(), TODAY)).toMatchObject({
      kind: "insufficient-data",
      weeksWithWorkouts: 1,
    });
  });
});

describe("computeReadiness — przewyższenie", () => {
  const fourWeeksFlat = [0, 1, 2, 3].map((week) => inWeek(week, 0, 10));

  it("bieg bez przewyższenia daje pełne 25 pkt mimo płaskich treningów", () => {
    const result = scored(computeReadiness(fourWeeksFlat, race({ elevationGainM: 0 }), TODAY));
    const elevation = result.components.find((c) => c.key === "elevation");
    expect(elevation?.points).toBe(25);
    expect(elevation?.flatRace).toBe(true);
    expect(result.strengths).toContain("elevation");
  });

  it("bieg poniżej 5 m/km (maraton 42 km, 200 m) jest płaski", () => {
    const result = scored(computeReadiness(fourWeeksFlat, race({ distanceKm: 42, elevationGainM: 200 }), TODAY));
    expect(result.components.find((c) => c.key === "elevation")?.points).toBe(25);
  });

  it("bieg z 5 m/km nie jest już płaski", () => {
    const result = scored(computeReadiness(fourWeeksFlat, race({ distanceKm: 40, elevationGainM: 200 }), TODAY));
    expect(result.components.find((c) => c.key === "elevation")?.points).toBe(0);
  });

  it("liczy D+/km jako sumę przewyższeń przez sumę dystansu", () => {
    const workouts = [inWeek(0, 0, 20), run(1, 5, 250), inWeek(1, 0, 10), inWeek(2, 0, 10), inWeek(3, 0, 10)];
    const result = scored(computeReadiness(workouts, race(), TODAY));
    expect(result.components.find((c) => c.key === "elevation")?.actual).toBe(4.55); // 250 m / 55 km, zaokrąglone do 0,01 (średnia z treningów dałaby 25);
  });
});

describe("computeReadiness — punkty i uzasadnienie", () => {
  it("składowa powyżej progu ląduje w mocnych stronach i nie przekracza maksimum", () => {
    const workouts = [...referenceWorkouts(), inWeek(0, 3, 70, 20)];
    const result = scored(computeReadiness(workouts, race(), TODAY));
    const longest = result.components.find((c) => c.key === "longestRun");
    expect(longest?.points).toBe(30);
    expect(longest?.ratio).toBe(1);
    expect(result.strengths).toContain("longestRun");
    expect(result.gaps).not.toContain("longestRun");
  });

  it("wynik mieści się w 0–100 i jest liczbą całkowitą", () => {
    const result = scored(
      computeReadiness(
        [0, 1, 2, 3].map((week) => inWeek(week, 0, 1)),
        race(),
        TODAY,
      ),
    );
    expect(Number.isInteger(result.score)).toBe(true);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(100);
  });
});

describe("computeReadiness — wynik na granicy kategorii", () => {
  // Wyrocznia: ręczne wyliczenie z PRD (Business Logic → Parametry reguły) i decyzji F1
  // (context/archive/2026-11-25-readiness-score/reviews/impl-review.md: punkty składowych zaokrąglane do 0,01 przed sumą).
  // Bieg płaski 100 km za 100 dni (≥ 12 tyg. → oczekiwany poziom 50%): progi — najdłuższy 100 × 50% × 50% = 25 km,
  // objętość 100 × 70% × 50% = 35 km/tydz.; przewyższenie płaskie = 25 pkt. 4 tygodnie po 1 treningu d km:
  // najdłuższy = 30 × min(1, d/25), objętość (średnia 4 tygodni = d) = 30 × min(1, d/35), regularność 0/12 tyg. = 0 pkt.
  const flatFarRace = race({ distanceKm: 100, elevationGainM: 0, raceDate: addDays(TODAY, 100) });

  it.each([
    // d, najdłuższy, objętość, suma → wynik, kategoria
    [11.9, "14,28 + 10,20 + 25 = 49,48", 49, "Niegotowy"],
    [11.91, "14,29 + 10,21 + 25 = 49,50", 50, "W trakcie przygotowań"],
    [28.57, "30 + 24,49 + 25 = 79,49", 79, "W trakcie przygotowań"],
    // F1: bez zaokrąglenia składowych suma to 30 + 24,497… + 25 = 79,497 → 79; z zaokrągleniem 24,50 → 79,50 → 80.
    [28.58, "30 + 24,50 + 25 = 79,50", 80, "Gotowy"],
  ])("4 tygodnie po %s km (%s) → %d pkt, %s", (distanceKm, _sum, score, category) => {
    const workouts = [0, 1, 2, 3].map((week) => inWeek(week, 0, distanceKm));
    const result = scored(computeReadiness(workouts, flatFarRace, TODAY));
    expect(result.score).toBe(score);
    expect(result.category).toBe(category);
  });
});

describe("computeReadiness — niecałkowita liczba tygodni do startu", () => {
  it("83 dni do startu: poziom 0,5 + (12 − 83/7)/10 × 0,5 ≈ 50,71%, próg najdłuższego treningu 25,36 km", () => {
    // Wyrocznia: PRD — poziom rośnie liniowo od 50% (12 tyg.) do 100% (2 tyg.); tygodnie = dni / 7 bez zaokrąglenia.
    // 83/7 = 11,857 tyg. → 0,5 + 0,142857/10 × 0,5 = 0,507143; próg = 100 km × 50% × 0,507143 = 25,357 → 25,36.
    const workouts = [0, 1, 2, 3].map((week) => inWeek(week, 0, 10));
    const result = scored(computeReadiness(workouts, race({ raceDate: addDays(TODAY, 83) }), TODAY));
    expect(result.expectedLevel).toBeCloseTo(0.507143, 5);
    expect(result.components.find((c) => c.key === "longestRun")?.threshold).toBe(25.36);
  });
});

describe("computeReadiness — regularność na progu 75%", () => {
  // Wyrocznia: PRD — 100% składowej, gdy ≥ 75% tygodni okna (9 z 12) ma co najmniej 3 treningi; próg bez skalowania.
  const threePerWeek = (weeks: number[]) => weeks.flatMap((week) => [0, 1, 2].map((day) => inWeek(week, day, 10)));

  it("9 z 12 tygodni z 3 treningami → 75%, pełne 15 pkt i mocna strona", () => {
    const result = scored(computeReadiness(threePerWeek([0, 1, 2, 3, 4, 5, 6, 7, 8]), race(), TODAY));
    const regularity = result.components.find((c) => c.key === "regularity");
    expect(regularity?.actual).toBe(75);
    expect(regularity?.points).toBe(15);
    expect(result.strengths).toContain("regularity");
  });

  it("8 z 12 tygodni z 3 treningami (+1 trening w 9. tygodniu) → 66,67%, brak", () => {
    const workouts = [...threePerWeek([0, 1, 2, 3, 4, 5, 6, 7]), inWeek(8, 0, 10)];
    const result = scored(computeReadiness(workouts, race(), TODAY));
    const regularity = result.components.find((c) => c.key === "regularity");
    expect(regularity?.actual).toBeCloseTo(66.67, 2);
    // PRD: składowa proporcjonalnie do progu — 66,67% / 75% × 15 pkt = 13,334 → 13,33 (F1: punkty do 0,01).
    expect(regularity?.points).toBe(13.33);
    expect(result.gaps).toContain("regularity");
  });
});

describe("expectedLevel", () => {
  it.each([
    [20, 0.5],
    [12, 0.5],
    [7, 0.75],
    [2, 1],
    [1, 1],
    [0, 1],
  ])("dla %s tygodni do startu wynosi %s", (weeks, level) => {
    expect(expectedLevel(weeks)).toBeCloseTo(level, 10);
  });
});

describe("readinessCategory — progi z PRD", () => {
  it.each([
    [0, "Niegotowy"],
    [49, "Niegotowy"],
    [50, "W trakcie przygotowań"],
    [79, "W trakcie przygotowań"],
    [80, "Gotowy"],
    [100, "Gotowy"],
  ])("%d pkt → %s", (score, category) => {
    expect(readinessCategory(score)).toBe(category);
  });
});
