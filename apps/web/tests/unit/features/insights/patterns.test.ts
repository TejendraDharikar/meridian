import { describe, expect, it } from "vitest";
import { findPatterns } from "@/features/insights/patterns";
import type { InsightPeriod, MetricInsight } from "@/features/insights/types";
import { addDays } from "@/lib/calendar-date";
import { makeInsights, NOTHING } from "@tests/support/insight-fixtures";

const FIRST_DAY = "2026-12-01";
const LAST_DAY = "2026-12-31";

function metric(name: string, unit: string, buckets: (number | null)[]): MetricInsight {
  return {
    metricId: name,
    name,
    unit,
    goalMin: null,
    goalMax: null,
    average: null,
    previousAverage: null,
    daysLogged: buckets.length,
    buckets,
  };
}

const SLEEP = metric("Sleep", "hours", [8, 7, 7.5, 5, 6, 6.5]);
const MOOD = metric("Mood", "1-5", [5, 4, 5, 2, 3, 3]);

function month(metrics: MetricInsight[], workouts: number[] = [], period: InsightPeriod = "MONTH") {
  const buckets = Array.from({ length: 6 }, (_, index) => ({
    start: addDays(FIRST_DAY, index),
    totals: { ...NOTHING, workouts: workouts[index] ?? 0 },
  }));
  return makeInsights({ period, buckets, metrics });
}

describe("findPatterns", () => {
  it("compares the mood after enough sleep with the mood after less", () => {
    expect(findPatterns(month([SLEEP, MOOD]), LAST_DAY)).toEqual([
      {
        title: "Mood after sleep",
        unit: "1-5",
        groups: [
          { label: "After 7 hours or more", days: 3, average: expect.closeTo(4.67, 2) as number },
          { label: "After less sleep", days: 3, average: expect.closeTo(2.67, 2) as number },
        ],
      },
    ]);
  });

  it("uses the sleep goal when there is one", () => {
    const patterns = findPatterns(month([{ ...SLEEP, goalMin: 6.5 }, MOOD]), LAST_DAY);
    // Four nights reach 6.5 hours, which leaves only two on the other side.
    expect(patterns).toEqual([]);
  });

  it("compares workout days with rest days", () => {
    const patterns = findPatterns(month([SLEEP, MOOD], [1, 1, 2, 0, 0, 0]), LAST_DAY);

    expect(patterns.map((pattern) => pattern.title)).toEqual([
      "Mood after sleep",
      "Mood and training",
      "Sleep and training",
    ]);
    expect(patterns[2]?.groups[0]).toMatchObject({ days: 3, average: 7.5 });
  });

  it("says nothing with too few days, days still to come, or a bar per month", () => {
    const gaps = metric("Mood", "1-5", [5, null, 5, 2, 3, 3]);
    expect(findPatterns(month([SLEEP, gaps]), LAST_DAY)).toEqual([]);
    expect(findPatterns(month([SLEEP, MOOD]), addDays(FIRST_DAY, 3))).toEqual([]);
    expect(findPatterns(month([SLEEP, MOOD], [], "YEAR"), LAST_DAY)).toEqual([]);
    expect(findPatterns(month([]), LAST_DAY)).toEqual([]);
  });
});
