// Copied from apps/web/src/features/today/attention.ts. Keep the two the same; share them on a third copy.

import { type CalendarDate, daysBetween } from "@/lib/dates";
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
