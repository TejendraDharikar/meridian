// Copied from apps/web/src/lib/bar-chart.ts. Keep the two the same; share them on a third copy.

/** Aim for about this many gridlines between the lowest and highest value. */
const TARGET_TICK_COUNT = 4;
const NICE_STEPS = [1, 2, 5, 10] as const;
const DECIMAL_BASE = 10;
/** Up to this many bars, every bar has a label under it. */
const MAX_LABELLED_BARS = 7;
/** The room in CSS pixels that a label such as "23 Nov" needs to stay clear of the next one. */
const MIN_LABEL_WIDTH = 42;
const PERCENT = 100;

/**
 * The smallest 1, 2 or 5 × 10ⁿ step that splits `span` into at most TARGET_TICK_COUNT parts.
 * Never below one: amounts are whole minor units, and other charts count whole things.
 */
export function niceStep(span: number): number {
  const rough = Math.max(span / TARGET_TICK_COUNT, 1);
  const magnitude = DECIMAL_BASE ** Math.floor(Math.log10(rough));
  const step = NICE_STEPS.find((candidate) => candidate * magnitude >= rough) ?? DECIMAL_BASE;
  return step * magnitude;
}

export interface BarAxis {
  /** Gridline values with their height in percent of the plot, lowest first. */
  ticks: { value: number; percent: number }[];
  /** A value's height in percent of the plot. */
  toPercent: (value: number) => number;
}

/**
 * An axis from zero up to a whole step at or above the highest value. Steps are round numbers of
 * `unit`, so minutes can have gridlines at whole hours (60) and grams at whole kilograms (1000).
 */
export function buildBarAxis(values: readonly number[], unit = 1): BarAxis {
  const highest = Math.max(0, ...values);
  const step = niceStep(highest / unit) * unit;
  const stepCount = Math.max(1, Math.ceil(highest / step));
  const top = stepCount * step;
  const toPercent = (value: number) => (Math.max(0, value) / top) * PERCENT;
  const ticks = Array.from({ length: stepCount + 1 }, (_, index) => {
    const value = index * step;
    return { value, percent: toPercent(value) };
  });
  return { ticks, toPercent };
}

/** Label every bar when there are few and the plot is wide, otherwise so few that none touch. */
export function labelInterval(barCount: number, plotWidth: number): number {
  const fittingCount = Math.max(1, Math.floor(plotWidth / MIN_LABEL_WIDTH));
  return Math.max(1, Math.ceil(barCount / Math.min(MAX_LABELLED_BARS, fittingCount)));
}
