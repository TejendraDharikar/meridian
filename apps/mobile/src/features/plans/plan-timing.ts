// Copied from apps/web/src/features/plans/plan-timing.ts. Keep the two the same; share them on a third copy.

import { type CalendarDate, daysBetween } from "@/lib/dates";
import type { Plan } from "./types";

function days(count: number): string {
  return `${String(count)} ${count === 1 ? "day" : "days"}`;
}

/** A short phrase about where the plan stands, e.g. "12 days left" or "3 days overdue". */
export function describeTiming(plan: Plan, today: CalendarDate): string {
  switch (plan.status) {
    case "DONE":
      return "Completed";
    case "UPCOMING": {
      const until = daysBetween(today, plan.startDate);
      return until === 1 ? "Starts tomorrow" : `Starts in ${days(until)}`;
    }
    case "OVERDUE":
      return `${days(daysBetween(plan.endDate, today))} overdue`;
    case "IN_PROGRESS": {
      const left = daysBetween(today, plan.endDate);
      return left === 0 ? "Ends today" : `${days(left)} left`;
    }
  }
}
