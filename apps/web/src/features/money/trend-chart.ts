import type { MonthTotals } from "./types";

/** Bars never grow wider than this, however few months are shown (thin marks read better). */
const MAX_BAR_WIDTH = 24;
/** Share of each month's band a bar may take before the cap applies. */
const BAR_SHARE_OF_BAND = 0.3;
/** The surface gap between a month's income and spent bars. */
const PAIR_GAP = 2;
/** Radius of a bar's top corners; the baseline end stays square. */
const BAR_RADIUS = 4;
/** Aim for about this many gridlines between the lowest and highest value. */
const TARGET_TICK_COUNT = 4;
const NICE_STEPS = [1, 2, 5, 10] as const;
const DECIMAL_BASE = 10;

export interface ChartSize {
  width: number;
  height: number;
}

export interface BarShape {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface MonthColumn {
  month: string;
  /** Left edge and width of the month's band, which is also its hover and click target. */
  bandX: number;
  bandWidth: number;
  income: BarShape;
  spent: BarShape;
  /** Where the net line passes through this month. */
  net: { x: number; y: number };
}

export interface MoneyTrendChart {
  columns: MonthColumn[];
  /** The y of zero, where every bar starts. */
  baselineY: number;
  /** Gridline values (minor units) and their y, lowest first. */
  ticks: { value: number; y: number }[];
}

/**
 * The smallest 1, 2 or 5 × 10ⁿ step that splits `span` into at most TARGET_TICK_COUNT parts.
 * Never below one minor unit, since amounts are whole minor units.
 */
export function niceStep(span: number): number {
  const rough = Math.max(span / TARGET_TICK_COUNT, 1);
  const magnitude = DECIMAL_BASE ** Math.floor(Math.log10(rough));
  const step = NICE_STEPS.find((candidate) => candidate * magnitude >= rough) ?? DECIMAL_BASE;
  return step * magnitude;
}

/** The value range the axis covers: always includes zero, widened to whole steps. */
function valueRange(months: readonly MonthTotals[]) {
  const values = months.flatMap((month) => [month.incomeMinor, month.expenseMinor, month.netMinor]);
  const highest = Math.max(0, ...values);
  const lowest = Math.min(0, ...values);
  const step = niceStep(highest - lowest);
  return {
    step,
    top: Math.max(step, Math.ceil(highest / step) * step),
    bottom: Math.floor(lowest / step) * step,
  };
}

/** A bar from the baseline up to `value`, which is never negative (income and spending). */
function barShape(x: number, width: number, value: number, toY: (v: number) => number): BarShape {
  const top = toY(value);
  return { x, y: top, width, height: toY(0) - top };
}

/**
 * Lays out income and spent bars side by side for each month, and the net line through the
 * middle of each month, on one shared axis that includes zero (net can be negative).
 */
export function buildMoneyTrendChart(
  months: readonly MonthTotals[],
  size: ChartSize,
): MoneyTrendChart {
  const { step, top, bottom } = valueRange(months);
  const toY = (value: number) => size.height - ((value - bottom) / (top - bottom)) * size.height;
  const bandWidth = size.width / Math.max(months.length, 1);
  const barWidth = Math.min(MAX_BAR_WIDTH, bandWidth * BAR_SHARE_OF_BAND);

  const columns = months.map((month, index) => {
    const bandX = index * bandWidth;
    const center = bandX + bandWidth / 2;
    return {
      month: month.month,
      bandX,
      bandWidth,
      income: barShape(center - PAIR_GAP / 2 - barWidth, barWidth, month.incomeMinor, toY),
      spent: barShape(center + PAIR_GAP / 2, barWidth, month.expenseMinor, toY),
      net: { x: center, y: toY(month.netMinor) },
    };
  });
  const tickCount = Math.round((top - bottom) / step);
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => {
    const value = bottom + index * step;
    return { value, y: toY(value) };
  });
  return { columns, baselineY: toY(0), ticks };
}

/** An SVG path for a bar with rounded top corners and a square base. Empty for a zero bar. */
export function toBarPath({ x, y, width, height }: BarShape): string {
  if (height <= 0) return "";
  const radius = Math.min(BAR_RADIUS, width / 2, height);
  const bottom = y + height;
  return [
    `M${String(x)},${String(bottom)}`,
    `V${String(y + radius)}`,
    `Q${String(x)},${String(y)} ${String(x + radius)},${String(y)}`,
    `H${String(x + width - radius)}`,
    `Q${String(x + width)},${String(y)} ${String(x + width)},${String(y + radius)}`,
    `V${String(bottom)}`,
    "Z",
  ].join(" ");
}

/** The net line through every month, as one SVG path. */
export function toNetPath(columns: readonly MonthColumn[]): string {
  return columns
    .map(
      (column, index) =>
        `${index === 0 ? "M" : "L"}${String(column.net.x)},${String(column.net.y)}`,
    )
    .join(" ");
}
