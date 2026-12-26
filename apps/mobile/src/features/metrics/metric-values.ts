// Copied from apps/web/src/features/metrics/metric-values.ts. The phone writes signs by hand and
// says "yesterday" only for the real yesterday, because its cards also show past days.

import { addDays, type CalendarDate, formatShortDate } from "@/lib/dates";
import type { MetricEntry } from "./types";

// Mirror MetricValue in openapi.yaml; the API enforces it too.
export const MAX_METRIC_MAGNITUDE = 1_000_000_000;
const MAX_FRACTION_DIGITS = 2;
const DISPLAY_LOCALE = "en-GB";

const valueFormat = new Intl.NumberFormat(DISPLAY_LOCALE, {
  maximumFractionDigits: MAX_FRACTION_DIGITS,
});

/** The number typed into a value field, or null when it is not a value the API accepts. */
export function parseMetricValue(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return Number.isFinite(value) && Math.abs(value) <= MAX_METRIC_MAGNITUDE ? value : null;
}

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

/** A signed difference, e.g. "+0.5" or "−2", or "No change". */
export function formatChange(change: number): string {
  const size = valueFormat.format(Math.abs(change));
  if (size === valueFormat.format(0)) return "No change";
  // Written by hand: Intl's signDisplay needs a newer Android than the app supports. The minus is
  // a true one (U+2212), as money amounts use.
  return `${change > 0 ? "+" : "−"}${size}`;
}

/**
 * How the latest value moved, saying what it is compared with: "+0.5 since yesterday",
 * "−3 since Fri 27 Nov" or "No change since yesterday". The comparison is with the entry
 * before, which is not always yesterday.
 */
export function describeChange(
  latest: MetricEntry,
  previous: MetricEntry,
  today: CalendarDate,
): string {
  const isYesterday = previous.date === addDays(today, -1);
  const since = isYesterday ? "yesterday" : formatShortDate(previous.date);
  return `${formatChange(latest.value - previous.value)} since ${since}`;
}

export interface LatestEntries {
  latest: MetricEntry | undefined;
  previous: MetricEntry | undefined;
}

/** The two most recent entries from a list sorted oldest first, as the API returns them. */
export function getLatestEntries(entries: readonly MetricEntry[]): LatestEntries {
  return { latest: entries.at(-1), previous: entries.at(-2) };
}
