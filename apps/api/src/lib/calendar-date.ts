/**
 * Calendar days as `YYYY-MM-DD` strings. A calendar day has no time zone of its own, so all
 * arithmetic happens at UTC midnight, which never shifts the day.
 */
export type CalendarDate = string;

const MS_PER_DAY = 86_400_000;
const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
// en-CA formats dates as YYYY-MM-DD.
const ISO_DATE_LOCALE = "en-CA";

/** The user's "today" for a given instant, e.g. 2026-11-28T20:00Z is 2026-11-29 in Asia/Kathmandu. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): CalendarDate {
  return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Converts a calendar day to the Date that Prisma stores in a DATE column. */
export function toDateColumn(date: CalendarDate): Date {
  if (!CALENDAR_DATE_PATTERN.test(date)) {
    throw new RangeError(`Not a calendar date: ${date}`);
  }
  const value = new Date(`${date}T00:00:00.000Z`);
  if (Number.isNaN(value.getTime()) || value.toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Not a calendar date: ${date}`);
  }
  return value;
}

/** True for a real `YYYY-MM-DD` day; false for shapes like `2026-2-1` or days like `2026-02-30`. */
export function isCalendarDate(value: string): boolean {
  try {
    toDateColumn(value);
    return true;
  } catch {
    return false;
  }
}

/** Converts a DATE column value back to a calendar day. */
export function fromDateColumn(value: Date): CalendarDate {
  return value.toISOString().slice(0, 10);
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return fromDateColumn(new Date(toDateColumn(date).getTime() + days * MS_PER_DAY));
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: CalendarDate, to: CalendarDate): number {
  return Math.round((toDateColumn(to).getTime() - toDateColumn(from).getTime()) / MS_PER_DAY);
}

const SUNDAY_FROM_GET_DAY = 0;
const ISO_SUNDAY = 7;

/** The ISO day of the week of a calendar day: 1 = Monday to 7 = Sunday. */
export function isoWeekday(date: CalendarDate): number {
  const day = toDateColumn(date).getUTCDay();
  return day === SUNDAY_FROM_GET_DAY ? ISO_SUNDAY : day;
}

/** The Monday of the week a day falls in. */
export function startOfWeek(date: CalendarDate): CalendarDate {
  return addDays(date, 1 - isoWeekday(date));
}

/** First day of the month `monthsAgo` months before the month containing `date`. */
export function startOfMonth(date: CalendarDate, monthsAgo = 0): CalendarDate {
  const value = toDateColumn(date);
  return fromDateColumn(
    new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() - monthsAgo, 1)),
  );
}

/** A calendar month as `YYYY-MM`; the contract checks the shape. */
export type CalendarMonth = string;

export interface DateRange {
  first: CalendarDate;
  last: CalendarDate;
}

/** First and last day of a month, e.g. `2028-02` is 2028-02-01 to 2028-02-29. */
export function monthRange(month: CalendarMonth): DateRange {
  const first = `${month}-01`;
  const nextMonth = new Date(toDateColumn(first));
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  return { first, last: addDays(fromDateColumn(nextMonth), -1) };
}

const MONTH_LENGTH = 7;

/** The month a day falls in, e.g. 2026-11-28 is `2026-11`. */
export function monthOf(date: CalendarDate): CalendarMonth {
  return date.slice(0, MONTH_LENGTH);
}

/** The `count` months ending with `month`, oldest first, e.g. 3 ending `2027-01` is Nov, Dec, Jan. */
export function monthsEndingWith(month: CalendarMonth, count: number): CalendarMonth[] {
  return Array.from({ length: count }, (_, index) =>
    monthOf(startOfMonth(`${month}-01`, count - 1 - index)),
  );
}
