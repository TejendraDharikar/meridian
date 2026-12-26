"use client";

import { WEIGHT_NAME } from "@/features/metrics/metric-presets";
import type { CalendarDate } from "@/lib/calendar-date";
import { kilogramsPer } from "../units";
import { convertLatest, findLog, useBodyMetrics } from "./use-body-metrics";

/** The latest body weight in kilograms, or undefined while loading or when there is none lately. */
export function useBodyWeight(today: CalendarDate): number | undefined {
  return convertLatest(findLog(useBodyMetrics(today).logs, WEIGHT_NAME), kilogramsPer);
}
