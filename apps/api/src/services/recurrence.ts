import type { RecurrenceFrequency } from "../generated/prisma/enums.js";
import { addDays, type CalendarDate, fromDateColumn, toDateColumn } from "../lib/calendar-date.js";

export type { RecurrenceFrequency };

export const RECURRING_STATUSES = ["ACTIVE", "PAUSED", "ENDED"] as const;
export type RecurringStatus = (typeof RECURRING_STATUSES)[number];

/**
 * The most repeats one rule records in one apply. A weekly rule started years back would otherwise
 * flood the list in one go; the rest follow on the next apply.
 */
export const MAX_REPEATS_PER_APPLY = 400;
const DAYS_PER_WEEK = 7;

export interface Schedule {
  frequency: RecurrenceFrequency;
  /** Its day (and month, for yearly) anchors every repeat. */
  startDate: CalendarDate;
}

/**
 * The anchor day in the given month, or that month's last day when it is shorter. Date.UTC rolls a
 * month index of 12 over into January of the next year.
 */
function dayInMonth(year: number, monthIndex: number, anchorDay: number): CalendarDate {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  return fromDateColumn(new Date(Date.UTC(year, monthIndex, Math.min(anchorDay, lastDay))));
}

/** The repeat after `date`. Months and years count from the start date, so 31 Jan → 28 Feb → 31 Mar. */
export function nextRepeat(date: CalendarDate, schedule: Schedule): CalendarDate {
  if (schedule.frequency === "WEEKLY") return addDays(date, DAYS_PER_WEEK);
  const current = toDateColumn(date);
  const anchor = toDateColumn(schedule.startDate);
  if (schedule.frequency === "MONTHLY") {
    return dayInMonth(current.getUTCFullYear(), current.getUTCMonth() + 1, anchor.getUTCDate());
  }
  return dayInMonth(current.getUTCFullYear() + 1, anchor.getUTCMonth(), anchor.getUTCDate());
}

export interface DueRepeats {
  /** The dates to record now, oldest first. */
  dates: CalendarDate[];
  /** The first repeat not recorded by this apply. */
  nextDate: CalendarDate;
}

/** The repeats from `nextDate` up to `today` that fall on or before the end date, capped. */
export function dueRepeats(
  nextDate: CalendarDate,
  schedule: Schedule,
  today: CalendarDate,
  endDate: CalendarDate | null,
): DueRepeats {
  const dates: CalendarDate[] = [];
  let date = nextDate;
  const isDue = (day: CalendarDate) => day <= today && (endDate === null || day <= endDate);
  while (isDue(date) && dates.length < MAX_REPEATS_PER_APPLY) {
    dates.push(date);
    date = nextRepeat(date, schedule);
  }
  return { dates, nextDate: date };
}

/** The first repeat on or after `today`, for resuming: repeats missed while paused are skipped. */
export function firstRepeatFrom(
  nextDate: CalendarDate,
  schedule: Schedule,
  today: CalendarDate,
): CalendarDate {
  let date = nextDate;
  while (date < today) date = nextRepeat(date, schedule);
  return date;
}

export function deriveRecurringStatus(rule: {
  nextDate: CalendarDate;
  endDate: CalendarDate | null;
  pausedAt: Date | null;
}): RecurringStatus {
  if (rule.endDate !== null && rule.nextDate > rule.endDate) return "ENDED";
  return rule.pausedAt ? "PAUSED" : "ACTIVE";
}
