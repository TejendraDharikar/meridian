import { describe, expect, it } from "vitest";
import { forecastGoal } from "@/features/body/goal-forecast";
import { addDays } from "@/lib/calendar-date";

const TODAY = "2026-12-28";

/** A value every week up to today, changing by the same amount each time. */
function weekly(latestKg: number, kgPerWeek: number, count = 5) {
  return Array.from({ length: count }, (_, index) => {
    const weeksAgo = count - 1 - index;
    return { date: addDays(TODAY, -7 * weeksAgo), kilograms: latestKg - kgPerWeek * weeksAgo };
  });
}

describe("forecastGoal", () => {
  it("carries the trend on to the goal", () => {
    // 2 kg to go at half a kilogram a week is four weeks.
    expect(forecastGoal(weekly(77, -0.5), 75, TODAY)).toEqual({
      kind: "ON_THE_WAY",
      kgPerWeek: expect.closeTo(-0.5) as number,
      date: "2027-01-25",
    });
    expect(forecastGoal(weekly(68, 0.25), 70, TODAY)).toMatchObject({ kind: "ON_THE_WAY" });
  });

  it("is not thrown off by one odd morning", () => {
    const points = weekly(77, -0.5);
    const odd = points.map((point, index) =>
      index === 2 ? { ...point, kilograms: point.kilograms + 1.5 } : point,
    );
    expect(forecastGoal(odd, 75, TODAY)).toMatchObject({
      kind: "ON_THE_WAY",
      kgPerWeek: expect.closeTo(-0.5) as number,
    });
  });

  it("says so when the weight is steady, going the wrong way or years away", () => {
    expect(forecastGoal(weekly(80, 0.01), 75, TODAY).kind).toBe("STEADY");
    expect(forecastGoal(weekly(80, 0.5), 75, TODAY).kind).toBe("WRONG_WAY");
    expect(forecastGoal(weekly(120, -0.1), 75, TODAY).kind).toBe("FAR_AWAY");
  });

  it("knows the goal is reached from a single value", () => {
    expect(forecastGoal(weekly(75.4, 0, 1), 75, TODAY).kind).toBe("AT_GOAL");
  });

  it("needs three values over two weeks, and leaves old ones out", () => {
    expect(forecastGoal([], 75, TODAY).kind).toBe("TOO_FEW");
    expect(forecastGoal(weekly(80, -0.5, 2), 75, TODAY).kind).toBe("TOO_FEW");
    const close = [3, 2, 1].map((days) => ({ date: addDays(TODAY, -days), kilograms: 80 }));
    expect(forecastGoal(close, 75, TODAY).kind).toBe("TOO_FEW");
    const old = weekly(80, -0.5).map((point) => ({ ...point, date: addDays(point.date, -60) }));
    expect(forecastGoal(old, 75, TODAY).kind).toBe("TOO_FEW");
  });

  it("never gives a date that has already gone", () => {
    const points = weekly(76.2, -1).map((point) => ({ ...point, date: addDays(point.date, -10) }));
    expect(forecastGoal(points, 75, TODAY)).toMatchObject({ date: "2026-12-29" });
  });
});
