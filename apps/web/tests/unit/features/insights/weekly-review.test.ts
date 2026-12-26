import { describe, expect, it } from "vitest";
import type { InsightTotals, MetricInsight } from "@/features/insights/types";
import { reviewedWeek, reviewSentences } from "@/features/insights/weekly-review";
import { makeInsights, NOTHING } from "@tests/support/insight-fixtures";

function sentences(
  totals: Partial<InsightTotals>,
  previous: Partial<InsightTotals> = {},
  metrics: MetricInsight[] = [],
) {
  return reviewSentences(
    makeInsights({
      totals: { ...NOTHING, ...totals },
      previousTotals: { ...NOTHING, ...previous },
      metrics,
    }),
    // Intl puts a no-break space after the currency.
  ).map((sentence) => sentence.replaceAll("\u00a0", " "));
}

function sleep(overrides: Partial<MetricInsight> = {}): MetricInsight {
  return {
    metricId: "sleep",
    name: "Sleep",
    unit: "hours",
    goalMin: null,
    goalMax: null,
    average: 7.2,
    previousAverage: null,
    daysLogged: 5,
    buckets: [],
    ...overrides,
  };
}

describe("reviewedWeek", () => {
  it.each([
    ["2026-12-28", "2026-12-21"],
    ["2026-12-30", "2026-12-21"],
    ["2026-12-31", null],
    ["2027-01-03", null],
  ])("on %s is %s", (today, week) => {
    expect(reviewedWeek(today)).toBe(week);
  });
});

describe("reviewSentences", () => {
  it("compares the week with the one before", () => {
    expect(
      sentences(
        { activitiesDone: 14, workouts: 3, workoutMinutes: 135, expenseMinor: 840_000 },
        { activitiesDone: 10, workouts: 9, expenseMinor: 1_024_000 },
      ),
    ).toEqual([
      "You did 14 activities, 4 more than the week before.",
      "You trained 3 times, for 2h 15m.",
      "You spent NPR 8,400.00, 18% less than the week before.",
    ]);
  });

  it("leaves the comparison out of a first week, and reads well with one of everything", () => {
    expect(
      sentences({ activitiesDone: 1, workouts: 1, expenseMinor: 500, incomeMinor: 100 }),
    ).toEqual([
      "You did 1 activity.",
      "You trained once.",
      "You spent NPR 5.00.",
      "You received NPR 1.00.",
    ]);
  });

  it("says when little changed or it went the other way", () => {
    expect(
      sentences(
        { activitiesDone: 3, expenseMinor: 1001 },
        { activitiesDone: 3, expenseMinor: 1000 },
      ),
    ).toEqual([
      "You did 3 activities, as many as the week before.",
      "You spent NPR 10.01, about the same as the week before.",
    ]);
    expect(sentences({ activitiesDone: 3 }, { activitiesDone: 5 })).toEqual([
      "You did 3 activities, 2 fewer than the week before.",
    ]);
  });

  it("is empty for a week without anything, even after a busy one", () => {
    expect(sentences({}, { activitiesDone: 5 }, [sleep({ average: null })])).toEqual([]);
  });

  it.each([
    [{ goalMin: 7 }, "Sleep averaged 7.2 hours, within your goal."],
    [{ goalMin: 8 }, "Sleep averaged 7.2 hours, below your goal."],
    [{ goalMax: 7 }, "Sleep averaged 7.2 hours, above your goal."],
    [{}, "Sleep averaged 7.2 hours."],
  ])("sets a metric with goal %o next to it", (goal, sentence) => {
    expect(sentences({}, {}, [sleep(goal)])).toEqual([sentence]);
  });

  it("stops at five, metrics with a goal first", () => {
    const metrics = [sleep({ name: "Mood" }), sleep({ name: "Water", goalMin: 2 })];
    const all = { activitiesDone: 2, workouts: 2, expenseMinor: 500, incomeMinor: 500 };

    const review = sentences(all, {}, metrics);

    expect(review).toHaveLength(5);
    expect(review.at(-1)).toMatch(/^Water/);
  });
});
