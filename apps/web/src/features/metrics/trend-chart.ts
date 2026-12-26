import { addDays, type CalendarDate, daysBetween } from "@/lib/calendar-date";
import type { MetricEntry } from "./types";

/** The ranges the chart can show, in days ending today. */
export const TREND_RANGES = [7, 30, 90] as const;
export type TrendRange = (typeof TREND_RANGES)[number];
export const DEFAULT_TREND_RANGE: TrendRange = 30;
/** Entries are fetched once for the longest range; shorter ranges are a slice of it. */
export const LONGEST_TREND_RANGE: TrendRange = 90;

export interface ChartBox {
  width: number;
  height: number;
  /** Space kept clear on every side so dots and strokes are not clipped. */
  padding: number;
}

export interface TrendPoint {
  date: CalendarDate;
  value: number;
  x: number;
  y: number;
}

export interface TrendChart {
  /** Runs of entries close enough to join. A longer gap breaks the line rather than bridging it. */
  segments: TrendPoint[][];
  points: TrendPoint[];
  min: number;
  max: number;
}

/** First day of a range that ends on (and includes) `today`. */
export function firstDayOfRange(today: CalendarDate, range: TrendRange): CalendarDate {
  return addDays(today, 1 - range);
}

/** The entries that fall inside the range, oldest first. */
export function entriesInRange(
  entries: readonly MetricEntry[],
  firstDay: CalendarDate,
  lastDay: CalendarDate,
): MetricEntry[] {
  return entries
    .filter((entry) => entry.date >= firstDay && entry.date <= lastDay)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
}

function splitIntoRuns(points: TrendPoint[], longestGap: number): TrendPoint[][] {
  const runs: TrendPoint[][] = [];
  for (const point of points) {
    const run = runs.at(-1);
    const last = run?.at(-1);
    if (run && last && daysBetween(last.date, point.date) <= longestGap) run.push(point);
    else runs.push([point]);
  }
  return runs;
}

/**
 * Places entries on a chart: days run left to right across the range and values bottom to top
 * between the lowest and highest value. A flat series sits in the middle. Entries up to `longestGap`
 * days apart are joined.
 */
export function buildTrendChart(
  entries: readonly MetricEntry[],
  firstDay: CalendarDate,
  lastDay: CalendarDate,
  box: ChartBox,
  longestGap = 1,
): TrendChart {
  const shown = entriesInRange(entries, firstDay, lastDay);
  const values = shown.map((entry) => entry.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const innerWidth = box.width - 2 * box.padding;
  const innerHeight = box.height - 2 * box.padding;
  const daySpan = Math.max(1, daysBetween(firstDay, lastDay));

  const points = shown.map((entry) => ({
    date: entry.date,
    value: entry.value,
    x: box.padding + (daysBetween(firstDay, entry.date) / daySpan) * innerWidth,
    y:
      box.padding +
      (max === min ? innerHeight / 2 : ((max - entry.value) / (max - min)) * innerHeight),
  }));
  return { segments: splitIntoRuns(points, longestGap), points, min, max };
}

/** An SVG path through the points of one run, e.g. "M 0 10 L 5 8". */
export function toSvgPath(run: readonly TrendPoint[]): string {
  return run
    .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
    .join(" ");
}
