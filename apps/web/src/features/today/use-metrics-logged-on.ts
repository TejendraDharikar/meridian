"use client";

import { useMetrics, useRecentEntries } from "@/features/metrics/api/use-metrics";
import type { CalendarDate } from "@/lib/calendar-date";
import { countMetricsLoggedOn, type DayCounts } from "./day-progress";

const NO_METRICS: DayCounts = { done: 0, total: 0 };

/**
 * Metrics logged on the day, from the same cached 90 days the metric cards use (ADR 0010).
 * While they load, or if they fail, it counts none, so the ring still shows activities.
 */
export function useMetricsLoggedOn(date: CalendarDate, today: CalendarDate): DayCounts {
  const metrics = useMetrics();
  const metricIds =
    metrics.data?.pages.flatMap((page) => page.items.map((metric) => metric.id)) ?? [];
  const entries = useRecentEntries(metricIds, today);
  if (metricIds.length === 0 || entries.some((query) => !query.data)) return NO_METRICS;
  const entriesByMetricId = new Map(
    metricIds.map((id, index) => [id, entries[index]?.data?.items ?? []] as const),
  );
  return countMetricsLoggedOn(entriesByMetricId, date);
}
