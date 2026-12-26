"use client";

import { useMetrics, useRecentEntries } from "@/features/metrics/api/use-metrics";
import { countLogged } from "@/features/metrics/log-cadence";
import type { CalendarDate } from "@/lib/calendar-date";
import type { DayCounts } from "./day-progress";

const NO_METRICS: DayCounts = { done: 0, total: 0 };

/**
 * Metrics logged on the day, out of those that belong to it, from the same cached 90 days the
 * metric cards use (ADR 0010). While they load, or if they fail, it counts none, so the ring still
 * shows activities.
 */
export function useMetricsLoggedOn(date: CalendarDate, today: CalendarDate): DayCounts {
  const metrics = useMetrics().data?.pages.flatMap((page) => page.items) ?? [];
  const entries = useRecentEntries(
    metrics.map((metric) => metric.id),
    today,
  );
  if (metrics.length === 0 || entries.some((query) => !query.data)) return NO_METRICS;
  const logs = metrics.map((metric, index) => ({
    metric,
    entries: entries[index]?.data?.items ?? [],
  }));
  return countLogged(logs, date);
}
