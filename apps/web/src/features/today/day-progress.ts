import type { CalendarDate } from "@/lib/calendar-date";
import type { MetricEntry } from "@/features/metrics/types";

export interface DayCounts {
  done: number;
  total: number;
}

export interface DayProgress extends DayCounts {
  /** The ring's accessible name, saying what the numbers count. */
  label: string;
}

/** How many of the metrics have a value on the day, given each metric's recent entries. */
export function countMetricsLoggedOn(
  entriesByMetricId: ReadonlyMap<string, readonly MetricEntry[]>,
  date: CalendarDate,
): DayCounts {
  const lists = [...entriesByMetricId.values()];
  return {
    done: lists.filter((entries) => entries.some((entry) => entry.date === date)).length,
    total: lists.length,
  };
}

/**
 * The day ring's numbers: activities done plus metrics logged, out of both. With no metrics it
 * reads as before ("1 of 2 activities done"), so it only says more when there is more to count.
 */
export function combineDayProgress(activities: DayCounts, metrics: DayCounts): DayProgress {
  const done = activities.done + metrics.done;
  const total = activities.total + metrics.total;
  if (metrics.total === 0) {
    return { done, total, label: `${String(done)} of ${String(total)} activities done` };
  }
  const activityPart = `${String(activities.done)} of ${String(activities.total)} activities`;
  const metricPart = `${String(metrics.done)} of ${String(metrics.total)} metrics logged`;
  return {
    done,
    total,
    label: `${String(done)} of ${String(total)} done: ${activityPart}, ${metricPart}`,
  };
}
