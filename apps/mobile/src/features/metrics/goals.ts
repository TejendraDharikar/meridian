// Copied from apps/web/src/features/metrics/goals.ts. Keep the two the same; share them on a third copy.

import { addDays, type CalendarDate } from "@/lib/dates";
import { metricValueParts } from "./metric-values";
import type { Metric, MetricEntry } from "./types";

/** A metric's daily target. Either side may be missing; both missing means no goal. */
export type MetricGoal = Pick<Metric, "goalMin" | "goalMax">;

/**
 * The app loads this many days of entries per metric (ADR 0010), so a streak that fills them all
 * may be longer, and is shown as "90+".
 */
export const STREAK_WINDOW_DAYS = 90;

export function hasGoal({ goalMin, goalMax }: MetricGoal): boolean {
  return goalMin !== null || goalMax !== null;
}

/** True when the value is inside the goal. A metric without a goal counts any value as met. */
export function meetsGoal(value: number, { goalMin, goalMax }: MetricGoal): boolean {
  if (goalMin !== null && value < goalMin) return false;
  if (goalMax !== null && value > goalMax) return false;
  return true;
}

/** "Goal 4–5 L", "Goal at least 8 hours", "Goal at most 2 hours", or null without a goal. */
export function describeGoal(goal: MetricGoal, unit: string | null): string | null {
  const { goalMin, goalMax } = goal;
  const withUnit = (value: number) => {
    const { number, suffix } = metricValueParts(value, unit);
    return suffix ? `${number} ${suffix}` : number;
  };
  if (goalMin !== null && goalMax !== null) {
    if (goalMin === goalMax) return `Goal ${withUnit(goalMin)}`;
    // The unit once at the end: "4–5 L", not "4 L–5 L".
    const { number: low } = metricValueParts(goalMin, unit);
    return `Goal ${low}–${withUnit(goalMax)}`;
  }
  if (goalMin !== null) return `Goal at least ${withUnit(goalMin)}`;
  if (goalMax !== null) return `Goal at most ${withUnit(goalMax)}`;
  return null;
}

export interface Streak {
  days: number;
  /** True when the streak reaches the oldest loaded day, so it may be longer. */
  isAtLeast: boolean;
}

/**
 * Days in a row, ending today, with a value that meets the goal (or any value, without a goal).
 * A day not logged yet today does not break the streak, so it counts back from yesterday then.
 * Entries are sorted oldest first, as the API returns them.
 */
export function currentStreak(
  entries: readonly MetricEntry[],
  today: CalendarDate,
  goal: MetricGoal,
): Streak {
  const valueByDate = new Map(entries.map((entry) => [entry.date, entry.value]));
  let day = valueByDate.has(today) ? today : addDays(today, -1);
  let days = 0;
  while (days < STREAK_WINDOW_DAYS) {
    const value = valueByDate.get(day);
    if (value === undefined || !meetsGoal(value, goal)) break;
    days += 1;
    day = addDays(day, -1);
  }
  return { days, isAtLeast: days >= STREAK_WINDOW_DAYS };
}

/** "5-day streak", "90+ day streak", or null when there is no streak to show. */
export function describeStreak({ days, isAtLeast }: Streak): string | null {
  if (days === 0) return null;
  return isAtLeast ? `${String(days)}+ day streak` : `${String(days)}-day streak`;
}

/** The chart's goal line: the side that must be reached, or the limit when there is only that. */
export function goalLine(
  goal: MetricGoal,
  unit: string | null,
): { value: number; label: string } | undefined {
  const value = goal.goalMin ?? goal.goalMax;
  const label = describeGoal(goal, unit);
  return value === null || label === null ? undefined : { value, label };
}
