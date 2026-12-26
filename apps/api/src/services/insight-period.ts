import {
  addDays,
  type CalendarDate,
  type DateRange,
  daysBetween,
  monthOf,
  monthRange,
  monthsEndingWith,
  startOfMonth,
  startOfWeek,
} from "../lib/calendar-date.js";

export type InsightPeriod = "WEEK" | "MONTH" | "YEAR";

const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;
const YEAR_LENGTH = 4;

function yearRange(date: CalendarDate): DateRange {
  const year = date.slice(0, YEAR_LENGTH);
  return { first: `${year}-01-01`, last: `${year}-12-31` };
}

/** The whole week (Monday to Sunday), month or year that a day falls in. */
export function periodRange(period: InsightPeriod, date: CalendarDate): DateRange {
  switch (period) {
    case "WEEK": {
      const first = startOfWeek(date);
      return { first, last: addDays(first, DAYS_PER_WEEK - 1) };
    }
    case "MONTH":
      return monthRange(monthOf(date));
    case "YEAR":
      return yearRange(date);
  }
}

function earlier(a: CalendarDate, b: CalendarDate): CalendarDate {
  return a < b ? a : b;
}

/**
 * The days to compare with: the period before, cut at the same number of days when the current
 * one is still running, so part of a week is never compared with a whole one.
 */
export function comparisonRange(
  period: InsightPeriod,
  current: DateRange,
  today: CalendarDate,
): DateRange {
  const previous = periodRange(period, addDays(current.first, -1));
  if (today >= current.last) return previous;
  const lastElapsed = addDays(previous.first, daysBetween(current.first, today));
  return { first: previous.first, last: earlier(previous.last, lastElapsed) };
}

/** The first day of each bar: every day of a week or month, every month of a year. */
export function bucketStarts(period: InsightPeriod, { first, last }: DateRange): CalendarDate[] {
  if (period === "YEAR") {
    return monthsEndingWith(monthOf(last), MONTHS_PER_YEAR).map((month) => `${month}-01`);
  }
  return Array.from({ length: daysBetween(first, last) + 1 }, (_, day) => addDays(first, day));
}

/** The bar a day belongs to. */
export function bucketStartOf(period: InsightPeriod, date: CalendarDate): CalendarDate {
  return period === "YEAR" ? startOfMonth(date) : date;
}
