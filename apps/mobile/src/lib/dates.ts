/** A day as `YYYY-MM-DD`, the API's CalendarDate. */
export type CalendarDate = string;

// en-CA formats dates as YYYY-MM-DD.
const ISO_DATE_LOCALE = "en-CA";
const DISPLAY_LOCALE = "en-GB";
const MS_PER_DAY = 86_400_000;
const MINUTES_PER_HOUR = 60;
const MONTHS_PER_YEAR = 12;

/** Today's date where the user lives, which may differ from the phone's own time zone. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): CalendarDate {
  return new Intl.DateTimeFormat(ISO_DATE_LOCALE, {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** Short human duration: 45 → "45m", 90 → "1h 30m", 120 → "2h". */
export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / MINUTES_PER_HOUR);
  const minutes = totalMinutes % MINUTES_PER_HOUR;
  if (hours === 0) return `${String(minutes)}m`;
  if (minutes === 0) return `${String(hours)}h`;
  return `${String(hours)}h ${String(minutes)}m`;
}

// The helpers below are copies from apps/web/src/lib/calendar-date.ts. A day has no time
// zone, so arithmetic happens at UTC midnight, which never shifts the day.

/** A calendar month as `YYYY-MM`, matching the API's CalendarMonth. */
export type CalendarMonth = string;

function toUtcDate(date: CalendarDate): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

const CALENDAR_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** True for a real `YYYY-MM-DD` day, so not for `2026-02-30`. */
export function isCalendarDate(value: string): boolean {
  if (!CALENDAR_DATE_PATTERN.test(value)) return false;
  const parsed = toUtcDate(value);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

export function addDays(date: CalendarDate, days: number): CalendarDate {
  return new Date(toUtcDate(date).getTime() + days * MS_PER_DAY).toISOString().slice(0, 10);
}

export function monthOf(date: CalendarDate): CalendarMonth {
  return date.slice(0, 7);
}

export function addMonths(month: CalendarMonth, months: number): CalendarMonth {
  const value = toUtcDate(`${month}-01`);
  value.setUTCMonth(value.getUTCMonth() + months);
  return value.toISOString().slice(0, 7);
}

/** Whole months from `from` to `to`; negative when `to` is earlier. */
export function monthsBetween(from: CalendarMonth, to: CalendarMonth): number {
  const start = toUtcDate(`${from}-01`);
  const end = toUtcDate(`${to}-01`);
  const years = end.getUTCFullYear() - start.getUTCFullYear();
  return years * MONTHS_PER_YEAR + end.getUTCMonth() - start.getUTCMonth();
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

/** For list headings, e.g. "Sat 28 Nov". */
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

/** For chart labels, e.g. "Nov", or "Jan 27" for January so a year change is visible. */
export function formatShortMonth(month: CalendarMonth): string {
  const isJanuary = month.endsWith("-01");
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    month: "short",
    ...(isJanuary ? { year: "2-digit" } : {}),
  }).format(toUtcDate(`${month}-01`));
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

/** With the year, e.g. "28 Nov 2026". */
export function formatFullDate(date: CalendarDate): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(toUtcDate(date));
}

/** "Today", "Yesterday", "Tomorrow", else the short date: a day's name relative to today. */
export function describeDay(date: CalendarDate, today: CalendarDate): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  if (date === addDays(today, 1)) return "Tomorrow";
  return formatShortDate(date);
}

/** The moment the phone's own clock shows `time` (`HH:MM`) on that day. */
export function phoneTimeOn(date: CalendarDate, time: string): Date {
  const [year = 0, month = 1, day = 1] = date.split("-").map(Number);
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hours, minutes);
}

const NOON_HOUR = 12;

/** "20:05" → "8:05 pm". */
export function formatClockTime(time: string): string {
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  const half = hours < NOON_HOUR ? "am" : "pm";
  return `${String(hours % NOON_HOUR || NOON_HOUR)}:${String(minutes).padStart(2, "0")} ${half}`;
}
