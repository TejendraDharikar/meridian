// Copied from apps/web/src/features/metrics (metric-values.ts and goals.ts, display only). Share
// them on a third copy.

import type { MetricInsight } from "./types";

const MAX_FRACTION_DIGITS = 2;
const valueFormat = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: MAX_FRACTION_DIGITS,
});

// A unit written as a range ("1-5", "0–10") is a rating scale, not a word to print after the number.
const SCALE_UNIT = /^\s*\d+\s*[-–]\s*(\d+)\s*$/;

/** The top of a rating scale unit such as "1-5", or null for an ordinary unit like "hours". */
export function scaleMaximum(unit: string | null): number | null {
  const match = unit ? SCALE_UNIT.exec(unit) : null;
  return match?.[1] ? Number(match[1]) : null;
}

/** The number and what follows it, kept apart so the unit can be drawn smaller. */
export interface MetricValueParts {
  number: string;
  /** "hours", "/ 5", or empty. */
  suffix: string;
}

export function metricValueParts(value: number, unit: string | null): MetricValueParts {
  const number = valueFormat.format(value);
  const maximum = scaleMaximum(unit);
  if (maximum !== null) return { number, suffix: `/ ${valueFormat.format(maximum)}` };
  return { number, suffix: unit ?? "" };
}

/** For display, e.g. "7.5 hours", "4 / 5" (rating scale) or "1,250". */
export function formatMetricValue(value: number, unit: string | null): string {
  const { number, suffix } = metricValueParts(value, unit);
  return suffix ? `${number} ${suffix}` : number;
}

type MetricGoal = Pick<MetricInsight, "goalMin" | "goalMax">;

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
