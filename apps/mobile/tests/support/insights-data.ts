import type { Insights, InsightTotals } from "@/features/insights/types";

export const NOTHING: InsightTotals = {
  activitiesDone: 0,
  activityMinutes: 0,
  workouts: 0,
  workoutMinutes: 0,
  volumeGrams: 0,
  incomeMinor: 0,
  expenseMinor: 0,
};

/** The week of Monday 21 December 2026, still running, with six activities done on Monday. */
export function makeInsights(overrides: Partial<Insights> = {}): Insights {
  return {
    period: "WEEK",
    range: { first: "2026-12-21", last: "2026-12-27" },
    comparedWith: { first: "2026-12-14", last: "2026-12-19" },
    isRunning: true,
    currency: "NPR",
    buckets: [
      { start: "2026-12-21", totals: { ...NOTHING, activitiesDone: 6 } },
      { start: "2026-12-27", totals: NOTHING },
    ],
    totals: { ...NOTHING, activitiesDone: 6 },
    previousTotals: { ...NOTHING, activitiesDone: 5 },
    metrics: [],
    ...overrides,
  };
}
