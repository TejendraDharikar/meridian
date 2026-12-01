import type { CalendarDate } from "../lib/calendar-date.js";

export const PLAN_STATUSES = ["UPCOMING", "IN_PROGRESS", "OVERDUE", "DONE"] as const;
export type PlanStatus = (typeof PLAN_STATUSES)[number];

interface PlanDates {
  startDate: CalendarDate;
  endDate: CalendarDate;
  completedAt: Date | null;
}

/**
 * A plan's status on the user's `today`. Both start and end days count as in progress. The
 * repository's status filter (`planStatusWhere`) encodes the same rules in SQL; keep them in step.
 */
export function derivePlanStatus(plan: PlanDates, today: CalendarDate): PlanStatus {
  if (plan.completedAt) return "DONE";
  if (plan.startDate > today) return "UPCOMING";
  if (plan.endDate < today) return "OVERDUE";
  return "IN_PROGRESS";
}
