// Copied from apps/web/src/features/insights/periods.ts. Keep the two the same; share them on a third copy.

import {
  addDays,
  addMonths,
  type CalendarDate,
  daysBetween,
  formatDayMonth,
  formatMonth,
  formatShortDate,
  formatShortMonth,
  monthOf,
} from "@/lib/dates";
import type { InsightPeriod, Insights } from "./types";

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;
const YEAR_LENGTH = 4;
const DAY_LENGTH = 2;
/** "Mon" in "Mon 21 Dec". */
const WEEKDAY_LENGTH = 3;
/** Any Monday, to count whole weeks from. */
const SOME_MONDAY: CalendarDate = "1970-01-05";

export const PERIOD_NOUNS: Record<InsightPeriod, string> = {
  WEEK: "week",
  MONTH: "month",
  YEAR: "year",
};

/** The Monday, first of the month or 1 January that starts a day's period, as the API does it. */
export function startOfPeriod(period: InsightPeriod, date: CalendarDate): CalendarDate {
  if (period === "MONTH") return `${monthOf(date)}-01`;
  if (period === "YEAR") return `${date.slice(0, YEAR_LENGTH)}-01-01`;
  const days = daysBetween(SOME_MONDAY, date);
  return addDays(SOME_MONDAY, Math.floor(days / DAYS_PER_WEEK) * DAYS_PER_WEEK);
}

/** The start of the period `steps` later, or earlier when negative. */
export function shiftPeriod(
  period: InsightPeriod,
  start: CalendarDate,
  steps: number,
): CalendarDate {
  if (period === "WEEK") return addDays(start, steps * DAYS_PER_WEEK);
  const months = period === "MONTH" ? steps : steps * MONTHS_PER_YEAR;
  return `${addMonths(monthOf(start), months)}-01`;
}

/** "21 Dec – 27 Dec", "December 2026" or "2026". */
export function periodTitle(
  period: InsightPeriod,
  start: CalendarDate,
  today: CalendarDate,
): string {
  if (period === "YEAR") return start.slice(0, YEAR_LENGTH);
  if (period === "MONTH") return formatMonth(monthOf(start));
  const currentYear = today.slice(0, YEAR_LENGTH);
  const last = addDays(start, DAYS_PER_WEEK - 1);
  return `${formatDayMonth(start, currentYear)} – ${formatDayMonth(last, currentYear)}`;
}

/** The text under a bar and its full name. */
export function bucketNames(
  period: InsightPeriod,
  start: CalendarDate,
): { label: string; name: string } {
  if (period === "YEAR") {
    return { label: formatShortMonth(monthOf(start)), name: formatMonth(monthOf(start)) };
  }
  const name = formatShortDate(start);
  const dayOfMonth = String(Number(start.slice(-DAY_LENGTH)));
  return { label: period === "WEEK" ? name.slice(0, WEEKDAY_LENGTH) : dayOfMonth, name };
}

/** What the numbers are compared with, e.g. "the same days last week" or "the month before". */
export function comparisonName({ period, isRunning }: Pick<Insights, "period" | "isRunning">) {
  const noun = PERIOD_NOUNS[period];
  return isRunning ? `the same days last ${noun}` : `the ${noun} before`;
}
