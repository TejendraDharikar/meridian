import { beforeEach, describe, expect, it } from "vitest";
import { ValidationError } from "../../../src/errors/app-errors.js";
import { InsightsService } from "../../../src/services/insights.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";
import { InMemoryExerciseRepository } from "../../support/fakes/in-memory-exercise.repository.js";
import { InMemoryInsightsRepository } from "../../support/fakes/in-memory-insights.repository.js";
import { InMemoryTransactionRepository } from "../../support/fakes/in-memory-transaction.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";
import { InMemoryWorkoutRepository } from "../../support/fakes/in-memory-workout.repository.js";
import { repsSet } from "../../support/gym-sets.js";

// Wednesday 25 November 2026 in Kathmandu.
const TODAY = "2026-11-25";
const METRIC = { unit: "hours", goalMin: null, goalMax: null };

let insights: InMemoryInsightsRepository;
let transactions: InMemoryTransactionRepository;
let workouts: InMemoryWorkoutRepository;
let exercises: InMemoryExerciseRepository;
let service: InsightsService;
let userId: string;

beforeEach(async () => {
  const users = new InMemoryUserRepository();
  insights = new InMemoryInsightsRepository();
  transactions = new InMemoryTransactionRepository(new InMemoryCategoryRepository());
  exercises = new InMemoryExerciseRepository();
  workouts = new InMemoryWorkoutRepository(exercises);
  const clock = new FakeClock(new Date("2026-11-25T06:00:00Z"));
  service = new InsightsService({ insights, transactions, workouts, users, clock });
  userId = (await users.create({ email: "a@b.test", displayName: "A", timeZone: "Asia/Kathmandu" }))
    .id;
});

function spend(date: string, amountMinor: number, currency = "NPR") {
  return transactions.create(userId, {
    type: "EXPENSE",
    amountMinor,
    currency,
    date,
    categoryId: null,
    note: null,
  });
}

describe("getInsights", () => {
  it("adds up a running week and compares it with the same days of the week before", async () => {
    insights.activityDays = [
      { date: "2026-11-16", count: 2, minutes: 40 },
      { date: "2026-11-20", count: 9, minutes: 900 },
      { date: "2026-11-23", count: 1, minutes: 30 },
      { date: TODAY, count: 3, minutes: 60 },
    ];
    await spend("2026-11-24", 50_000);
    await spend("2026-11-17", 20_000);
    const squat = await exercises.create(userId, {
      name: "Squat",
      kind: "STRENGTH",
      muscleGroup: "LEGS",
    });
    await workouts.create(userId, {
      date: "2026-11-24",
      name: "Legs",
      minutes: 40,
      notes: null,
      exercises: [{ exerciseId: squat.id, sets: [repsSet(5, 100)] }],
    });

    const result = await service.getInsights(userId, "WEEK", TODAY);

    expect(result.isRunning).toBe(true);
    expect(result.comparedWith).toEqual({ first: "2026-11-16", last: "2026-11-18" });
    expect(result.totals).toEqual({
      activitiesDone: 4,
      activityMinutes: 90,
      workouts: 1,
      workoutMinutes: 40,
      volumeGrams: 500_000,
      incomeMinor: 0,
      expenseMinor: 50_000,
    });
    expect(result.previousTotals).toMatchObject({ activitiesDone: 2, expenseMinor: 20_000 });
    expect(result.buckets.map((bucket) => bucket.totals.activityMinutes)).toEqual([
      30, 0, 60, 0, 0, 0, 0,
    ]);
  });

  it("leaves out other currencies and anything dated after today", async () => {
    await spend("2026-11-24", 100);
    await spend("2026-11-24", 900, "USD");
    await spend("2026-11-28", 5_000);

    const result = await service.getInsights(userId, "MONTH", TODAY);

    expect(result.totals.expenseMinor).toBe(100);
  });

  it("averages metrics per bar and against the period before, keeping one only logged then", async () => {
    insights.metrics = [
      {
        metricId: "sleep",
        name: "Sleep",
        ...METRIC,
        entries: [
          { date: "2026-10-02", value: 6 },
          { date: "2026-11-02", value: 7 },
          { date: "2026-11-04", value: 8 },
        ],
      },
      { metricId: "mood", name: "Mood", ...METRIC, entries: [{ date: "2026-10-05", value: 4 }] },
    ];

    const { metrics } = await service.getInsights(userId, "MONTH", TODAY);

    expect(metrics.map((metric) => metric.name)).toEqual(["Mood", "Sleep"]);
    expect(metrics[0]).toMatchObject({ average: null, previousAverage: 4, daysLogged: 0 });
    expect(metrics[1]).toMatchObject({ average: 7.5, previousAverage: 6, daysLogged: 2 });
    expect(metrics[1]?.buckets.slice(0, 4)).toEqual([null, 7, null, 8]);
  });

  it("refuses a period that has not started and an impossible day", async () => {
    await expect(service.getInsights(userId, "WEEK", "2026-11-30")).rejects.toThrow(
      ValidationError,
    );
    await expect(service.getInsights(userId, "WEEK", "2026-02-30")).rejects.toThrow(
      ValidationError,
    );
    // Later this week is still this week.
    await expect(service.getInsights(userId, "WEEK", "2026-11-29")).resolves.toBeDefined();
  });
});
