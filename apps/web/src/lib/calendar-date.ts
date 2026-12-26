/**
 * Calendar days as `YYYY-MM-DD` strings, matching the API's CalendarDate. A day has no time zone,
 * so arithmetic happens at UTC midnight, which never shifts the day.
 */
export type CalendarDate = string;

const MS_PER_DAY = 86_400_000;
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// en-CA formats dates as YYYY-MM-DD.
const ISO_DATE_LOCALE = "en-CA";
const DISPLAY_LOCALE = "en-GB";

function toUtcDate(date: CalendarDate): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

/** True for a real `YYYY-MM-DD` day, so a hand-edited URL cannot ask for `2026-02-30`. */
export function isCalendarDate(value: string): boolean {
  if (!CALENDAR_DATE_PATTERN.test(value)) return false;
  const parsed = toUtcDate(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** The user's "today" in their own time zone, not the browser's. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): CalendarDate {
  return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** The time on the user's clock as `HH:MM`, which sorts in the order of the day. */
export function clockTimeInTimeZone(timeZone: string, now: Date = new Date()): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(now);
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return new Date(toUtcDate(date).getTime() + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** For headings, e.g. "Saturday, 28 November 2026". */
export function formatLongDate(date: CalendarDate): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(toUtcDate(date));
}

/** A calendar month as `YYYY-MM`, matching the API's CalendarMonth. */
export type CalendarMonth = string;

const CALENDAR_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isCalendarMonth(value: string): boolean {
  return CALENDAR_MONTH_PATTERN.test(value);
}

export function monthOf(date: CalendarDate): CalendarMonth {
  return date.slice(0, 7);
}

export function addMonths(month: CalendarMonth, months: number): CalendarMonth {
  const value = toUtcDate(`${month}-01`);
  value.setUTCMonth(value.getUTCMonth() + months);
  return value.toISOString().slice(0, 7);
}

/** First and last day of a month, for date-range queries. */
export function monthRange(month: CalendarMonth): { first: CalendarDate; last: CalendarDate } {
  return { first: `${month}-01`, last: addDays(`${addMonths(month, 1)}-01`, -1) };
}

/** For headings, e.g. "November 2026". */
export function formatMonth(month: CalendarMonth): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  }).format(toUtcDate(`${month}-01`));
}

/** For chart labels, e.g. "Nov", or "Jan 27" for January so a year change is visible. */
export function formatShortMonth(month: CalendarMonth): string {
  const isJanuary = month.endsWith("-01");
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    month: "short",
    ...(isJanuary ? { year: "2-digit" } : {}),
  }).format(toUtcDate(`${month}-01`));
}

/** For list rows, e.g. "Sat 28 Nov". */
export function formatShortDate(date: CalendarDate): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(toUtcDate(date));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / MS_PER_DAY);
}

/** With the year always there, as for a birth date, e.g. "12 Apr 1997". */
export function formatFullDate(date: CalendarDate): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(toUtcDate(date));
}

/** For compact ranges, e.g. "8 Nov" or "8 Nov 2027" when the year differs from `currentYear`. */
export function formatDayMonth(date: CalendarDate, currentYear?: string): string {
  const sameYear = currentYear === undefined || date.startsWith(currentYear);
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(toUtcDate(date));
}
