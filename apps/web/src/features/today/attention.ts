import { type CalendarDate, daysBetween } from "@/lib/calendar-date";
import type { MetricEntry } from "@/features/metrics/types";
import type { BudgetProgress, RecurringTransaction } from "@/features/money/types";
import type { Plan } from "@/features/plans/types";

/** A plan in progress counts as ending soon when it ends within this many days (today is 0). */
export const PLAN_ENDING_SOON_DAYS = 2;

/** Overdue plans, then those ending within PLAN_ENDING_SOON_DAYS, soonest end first. */
export function plansNeedingAttention(plans: readonly Plan[], today: CalendarDate): Plan[] {
  return plans
    .filter(
      (plan) =>
        plan.status === "OVERDUE" ||
        (plan.status === "IN_PROGRESS" &&
          daysBetween(today, plan.endDate) <= PLAN_ENDING_SOON_DAYS),
    )
    .sort((a, b) => a.endDate.localeCompare(b.endDate));
}

/** Active repeats due today or already past due (recorded when Money next opens). */
export function repeatsDue(
  rules: readonly RecurringTransaction[],
  today: CalendarDate,
): RecurringTransaction[] {
  return rules.filter(
    (rule) => rule.status === "ACTIVE" && rule.nextDate !== null && rule.nextDate <= today,
  );
}

export function budgetsOver(budgets: readonly BudgetProgress[]): BudgetProgress[] {
  return budgets.filter((budget) => budget.status === "OVER");
}

/** The ids of metrics with no value for today, given each metric's recent entries. */
export function metricsNotLoggedToday(
  entriesByMetricId: ReadonlyMap<string, readonly MetricEntry[]>,
  today: CalendarDate,
): string[] {
  return [...entriesByMetricId]
    .filter(([, entries]) => !entries.some((entry) => entry.date === today))
    .map(([metricId]) => metricId);
}
