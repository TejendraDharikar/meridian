import { describe, expect, it } from "vitest";
import type { MetricEntry } from "@/features/metrics/types";
import type { BudgetProgress, RecurringTransaction } from "@/features/money/types";
import type { Plan } from "@/features/plans/types";
import {
  budgetsOver,
  metricsNotLoggedToday,
  plansNeedingAttention,
  repeatsDue,
} from "@/features/today/attention";

const TODAY = "2026-12-05";

function plan(title: string, status: Plan["status"], endDate: string): Plan {
  return {
    id: title,
    title,
    description: null,
    startDate: "2026-11-01",
    endDate,
    completedAt: null,
    status,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  };
}

function rule(
  id: string,
  status: RecurringTransaction["status"],
  nextDate: string | null,
): RecurringTransaction {
  return {
    id,
    type: "EXPENSE",
    amountMinor: 100,
    currency: "NPR",
    categoryId: null,
    note: null,
    frequency: "MONTHLY",
    startDate: "2026-11-01",
    endDate: null,
    nextDate,
    status,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  };
}

function budget(id: string, status: BudgetProgress["status"]): BudgetProgress {
  return {
    id,
    categoryId: id,
    categoryName: id,
    amountMinor: 100,
    currency: "NPR",
    spentMinor: 0,
    remainingMinor: 100,
    status,
  };
}

function entry(date: string): MetricEntry {
  return {
    id: date,
    metricId: "metric",
    date,
    value: 1,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  };
}

describe("plansNeedingAttention", () => {
  it("keeps overdue plans and those ending within two days, soonest end first", () => {
    const plans = [
      plan("Later", "IN_PROGRESS", "2026-12-08"),
      plan("Soon", "IN_PROGRESS", "2026-12-07"),
      plan("Today", "IN_PROGRESS", TODAY),
      plan("Late", "OVERDUE", "2026-12-01"),
      plan("Done", "DONE", "2026-12-05"),
      plan("Upcoming", "UPCOMING", "2026-12-06"),
    ];

    expect(plansNeedingAttention(plans, TODAY).map((item) => item.title)).toEqual([
      "Late",
      "Today",
      "Soon",
    ]);
  });
});

describe("repeatsDue and budgetsOver", () => {
  it("keeps active repeats due today or earlier, and budgets over their limit", () => {
    const rules = [
      rule("due", "ACTIVE", TODAY),
      rule("late", "ACTIVE", "2026-12-01"),
      rule("later", "ACTIVE", "2026-12-06"),
      rule("paused", "PAUSED", "2026-12-01"),
      rule("ended", "ENDED", null),
    ];
    const budgets = [budget("over", "OVER"), budget("near", "NEAR")];

    expect(repeatsDue(rules, TODAY).map((item) => item.id)).toEqual(["due", "late"]);
    expect(budgetsOver(budgets).map((item) => item.id)).toEqual(["over"]);
  });
});

describe("metricsNotLoggedToday", () => {
  it("lists the metrics with no value for today", () => {
    const entries = new Map([
      ["sleep", [entry("2026-12-04"), entry(TODAY)]],
      ["weight", [entry("2026-12-04")]],
      ["water", []],
    ]);

    expect(metricsNotLoggedToday(entries, TODAY)).toEqual(["weight", "water"]);
  });
});
