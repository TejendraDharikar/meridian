"use client";

import { useMetrics, useRecentEntries } from "@/features/metrics/api/use-metrics";
import { MEASUREMENT_NAMES, WEIGHT_NAME } from "@/features/metrics/metric-presets";
import type { MetricLog } from "@/features/metrics/log-cadence";
import type { CalendarDate } from "@/lib/calendar-date";

const BODY_METRIC_NAMES = new Set(
  [WEIGHT_NAME, ...MEASUREMENT_NAMES].map((name) => name.toLowerCase()),
);

/** The body's metrics with their recent entries, by lowercase name. Ones not tracked are missing. */
export type BodyLogs = ReadonlyMap<string, MetricLog>;

/** The user's weight and body measurements, which are ordinary metrics (ADR 0040). */
export function useBodyMetrics(today: CalendarDate) {
  const query = useMetrics();
  const metrics = (query.data?.pages.flatMap((page) => page.items) ?? []).filter(({ name }) =>
    BODY_METRIC_NAMES.has(name.toLowerCase()),
  );
  const entries = useRecentEntries(
    metrics.map((metric) => metric.id),
    today,
  );
  const logs: BodyLogs = new Map(
    metrics.map((metric, index) => [
      metric.name.toLowerCase(),
      { metric, entries: entries[index]?.data?.items ?? [] },
    ]),
  );
  return {
    logs,
    isPending: query.isPending || query.hasNextPage || entries.some((entry) => entry.isPending),
    isError: query.isError || entries.some((entry) => entry.isError),
    refetch: () => {
      void query.refetch();
      for (const entry of entries) if (entry.isError) void entry.refetch();
    },
  };
}

export function findLog(logs: BodyLogs, name: string): MetricLog | undefined {
  return logs.get(name.toLowerCase());
}

/** The latest value in a common unit, or undefined when there is none, it makes no sense or its unit is unknown. */
export function convertLatest(
  log: MetricLog | undefined,
  factorOf: (unit: string | null) => number | null,
): number | undefined {
  const value = log?.entries.at(-1)?.value;
  const factor = factorOf(log?.metric.unit ?? null);
  return value === undefined || value <= 0 || factor === null ? undefined : value * factor;
}
