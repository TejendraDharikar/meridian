// Copied from apps/web/src/features/metrics/log-cadence.ts. Keep the two the same; share them on a third copy.

import { type CalendarDate, daysBetween } from "@/lib/dates";
import { MEASUREMENT_NAMES, WEIGHT_NAME } from "./metric-presets";
import type { Metric, MetricEntry } from "./types";

const DAILY = 1;
const WEEKLY = 7;
const MONTHLY = 28;

const CADENCE_BY_NAME = new Map<string, number>([
  [WEIGHT_NAME.toLowerCase(), WEEKLY],
  ...MEASUREMENT_NAMES.map((name) => [name.toLowerCase(), MONTHLY] as const),
]);

/** A metric and its recent entries. */
export interface MetricLog {
  metric: Metric;
  entries: readonly MetricEntry[];
}

/**
 * How often a metric is worth asking for, in days. Weight moves too little from day to day, and
 * body measurements from week to week, for a daily reminder to make sense (ADR 0040).
 */
export function daysBetweenLogs({ name }: Pick<Metric, "name">): number {
  return CADENCE_BY_NAME.get(name.toLowerCase()) ?? DAILY;
}

export function isLoggedDaily(metric: Pick<Metric, "name">): boolean {
  return daysBetweenLogs(metric) === DAILY;
}

/** Days without a value that a trend line may still join. A daily metric shows every missed day. */
export function longestJoinedGap(metric: Pick<Metric, "name">): number {
  const days = daysBetweenLogs(metric);
  return days === DAILY ? DAILY : days * 2;
}

export function isLoggedOn({ entries }: MetricLog, date: CalendarDate): boolean {
  return entries.some((entry) => entry.date === date);
}

/** True when the day has no value yet and the last one is long enough ago to ask for another. */
export function isDueOn(log: MetricLog, date: CalendarDate): boolean {
  const cadence = daysBetweenLogs(log.metric);
  return !log.entries.some((entry) => {
    const daysAgo = daysBetween(entry.date, date);
    return daysAgo >= 0 && daysAgo < cadence;
  });
}

/** How many of the metrics that belong to a day have a value on it. */
export function countLogged(
  logs: readonly MetricLog[],
  date: CalendarDate,
): { done: number; total: number } {
  const done = logs.filter((log) => isLoggedOn(log, date)).length;
  return { done, total: done + logs.filter((log) => isDueOn(log, date)).length };
}
