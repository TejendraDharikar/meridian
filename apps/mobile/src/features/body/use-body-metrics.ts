import type { MetricLog } from "@/features/metrics/log-cadence";
import { MEASUREMENT_NAMES, WEIGHT_NAME } from "@/features/metrics/metric-presets";
import { useMetrics, useRecentEntries } from "@/features/metrics/use-metrics";
import type { CalendarDate } from "@/lib/dates";
import { kilogramsPer } from "./units";

const BODY_METRIC_NAMES = [WEIGHT_NAME, ...MEASUREMENT_NAMES];
const WEIGHT_ONLY = [WEIGHT_NAME];

/** The body's metrics with their recent entries, by lowercase name. Ones not tracked are missing. */
export type BodyLogs = ReadonlyMap<string, MetricLog>;

/** The user's weight and body measurements, which are ordinary metrics (ADR 0040). */
export function useBodyMetrics(
  today: CalendarDate | undefined,
  names: readonly string[] = BODY_METRIC_NAMES,
) {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  const { data, error } = useMetrics();
  const metrics = (data ?? []).filter(({ name }) => wanted.has(name.toLowerCase()));
  const recent = useRecentEntries(
    metrics.map((metric) => metric.id),
    today,
  );
  const logs: BodyLogs = new Map(
    metrics.flatMap((metric, index) => {
      const entries = recent[index]?.entries;
      return entries ? [[metric.name.toLowerCase(), { metric, entries }] as const] : [];
    }),
  );
  return {
    logs,
    /** True once every value is here; saved copies count, so it opens offline too. */
    isLoaded: data !== undefined && recent.every(({ entries }) => entries !== undefined),
    error,
    hasLoadError: error !== null || recent.some(({ hasLoadError }) => hasLoadError),
  };
}

export function findLog(logs: BodyLogs, name: string): MetricLog | undefined {
  return logs.get(name.toLowerCase());
}

/** The latest value in a common unit; undefined without one, or when its unit is unknown. */
export function convertLatest(
  log: MetricLog | undefined,
  factorOf: (unit: string | null) => number | null,
): number | undefined {
  const value = log?.entries.at(-1)?.value;
  const factor = factorOf(log?.metric.unit ?? null);
  return value === undefined || value <= 0 || factor === null ? undefined : value * factor;
}

/** The Weight metric, or undefined while loading or when it is not tracked. */
export function useWeightLog(today: CalendarDate | undefined): MetricLog | undefined {
  return findLog(useBodyMetrics(today, WEIGHT_ONLY).logs, WEIGHT_NAME);
}

/** The latest body weight in kilograms, or undefined when there is none lately. */
export function useBodyWeight(today: CalendarDate): number | undefined {
  return convertLatest(useWeightLog(today), kilogramsPer);
}
