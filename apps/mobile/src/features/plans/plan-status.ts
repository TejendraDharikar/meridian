// Copied from apps/web/src/features/plans/plan-status.ts. Keep the two the same; share them on a third copy.

import type { CalendarDate } from "@/lib/dates";
import type { PlanStatus } from "./types";

/**
 * Mirrors the API's rule so an optimistic "reopen" can show the right status before the server
 * answers: done, else upcoming (starts after today), else overdue (ended before today), else in
 * progress.
 */
export function derivePlanStatus(
  plan: { startDate: CalendarDate; endDate: CalendarDate },
  isCompleted: boolean,
  today: CalendarDate,
): PlanStatus {
  if (isCompleted) return "DONE";
  if (plan.startDate > today) return "UPCOMING";
  if (plan.endDate < today) return "OVERDUE";
  return "IN_PROGRESS";
}

export const STATUS_LABELS: Record<PlanStatus, string> = {
  IN_PROGRESS: "In progress",
  UPCOMING: "Upcoming",
  OVERDUE: "Overdue",
  DONE: "Done",
};

/** Order of the filter pills and hero counts. */
export const STATUS_ORDER: readonly PlanStatus[] = ["IN_PROGRESS", "UPCOMING", "OVERDUE", "DONE"];
