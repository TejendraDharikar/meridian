import { describe, expect, it } from "vitest";
import type { Insights, InsightTotals } from "@/features/insights/types";
import { dayChecks, hasLoggedOn, planNotifications } from "@/features/reminders/day-checks";
import { DEFAULT_REMINDER_SETTINGS } from "@/features/reminders/reminder-settings";
import { makeInsights, NOTHING } from "@tests/support/insight-fixtures";
import { makePlan } from "@tests/support/plan-fixtures";

const YESTERDAY = "2026-12-25";
const TODAY = "2026-12-26";

function insightsWith(today: Partial<InsightTotals>, metrics: Insights["metrics"] = []) {
  return makeInsights({
    buckets: [
      { start: YESTERDAY, totals: { ...NOTHING, activitiesDone: 3 } },
      { start: TODAY, totals: { ...NOTHING, ...today } },
    ],
    metrics,
  });
}

function mood(buckets: (number | null)[]): Insights["metrics"][number] {
  return {
    metricId: "0194f0c2-0000-7000-8000-0000000000a1",
    name: "Mood",
    unit: null,
    goalMin: null,
    goalMax: null,
    average: 0,
    previousAverage: null,
    daysLogged: 1,
    buckets,
  };
}

describe("hasLoggedOn", () => {
  it("is false when only other days have something", () => {
    expect(hasLoggedOn(insightsWith({}, [mood([4, null])]), TODAY)).toBe(false);
  });

  it.each([{ activitiesDone: 1 }, { workouts: 1 }, { incomeMinor: 500 }, { expenseMinor: 500 }])(
    "is true with %o that day",
    (totals) => {
      expect(hasLoggedOn(insightsWith(totals), TODAY)).toBe(true);
    },
  );

  it("counts a metric entry, also one of zero", () => {
    expect(hasLoggedOn(insightsWith({}, [mood([null, 0])]), TODAY)).toBe(true);
  });
});

describe("planNotifications", () => {
  const bodies = (startDate: string, endDate: string) =>
    planNotifications([makePlan({ title: "Trek", startDate, endDate })], TODAY).map(
      ({ title, body }) => `${title}: ${body}`,
    );

  it("tells of a plan on its first day and the day before its last", () => {
    expect(bodies(TODAY, "2027-01-10")).toEqual(["Trek: This plan starts today."]);
    expect(bodies("2026-12-01", "2026-12-27")).toEqual(["Trek: This plan ends tomorrow."]);
  });

  it("tells once of a plan that starts today and ends tomorrow", () => {
    expect(bodies(TODAY, "2026-12-27")).toEqual(["Trek: This plan starts today."]);
  });

  it("is quiet on every other day", () => {
    expect(bodies(YESTERDAY, "2026-12-28")).toEqual([]);
    expect(bodies("2026-12-01", TODAY)).toEqual([]);
  });
});

describe("dayChecks", () => {
  it("holds only what is on, and a new time makes a new daily check", () => {
    const names = (changes: object) =>
      dayChecks({ ...DEFAULT_REMINDER_SETTINGS, ...changes }).map(({ name }) => name);

    expect(names({ rest: true })).toEqual([]);
    expect(names({ plans: true })).toEqual(["plans"]);
    expect(names({ daily: true })).not.toEqual(names({ daily: true, dailyTime: "21:00" }));
  });
});
