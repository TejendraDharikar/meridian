// Copied from apps/web/src/features/plans/timeline.ts. Keep the two the same; share them on a third copy.

import { addDays, addMonths, type CalendarDate, daysBetween, monthOf } from "@/lib/dates";

/** The window never shrinks below four weeks, so short plans do not fill the whole width. */
export const MIN_WINDOW_DAYS = 28;
/** Breathing room either side of the first start and last end. */
const PADDING_DAYS = 3;
const PERCENT = 100;
const MONTH_LABEL_LOCALE = "en-GB";

export interface TimelineWindow {
  start: CalendarDate;
  /** Last day shown (inclusive). */
  end: CalendarDate;
  totalDays: number;
}

export interface MonthTick {
  date: CalendarDate;
  label: string;
  percent: number;
}

interface DatedPlan {
  startDate: CalendarDate;
  endDate: CalendarDate;
}

function earliest(dates: CalendarDate[]): CalendarDate {
  return dates.reduce((min, date) => (date < min ? date : min));
}

function latest(dates: CalendarDate[]): CalendarDate {
  return dates.reduce((max, date) => (date > max ? date : max));
}

/**
 * Fits every plan and today, padded a few days each side and at least four weeks wide (extra width
 * is split evenly before and after).
 */
export function computeTimelineWindow(plans: DatedPlan[], today: CalendarDate): TimelineWindow {
  let start = addDays(earliest([today, ...plans.map((plan) => plan.startDate)]), -PADDING_DAYS);
  let end = addDays(latest([today, ...plans.map((plan) => plan.endDate)]), PADDING_DAYS);
  const shortfall = MIN_WINDOW_DAYS - (daysBetween(start, end) + 1);
  if (shortfall > 0) {
    start = addDays(start, -Math.floor(shortfall / 2));
    end = addDays(end, Math.ceil(shortfall / 2));
  }
  return { start, end, totalDays: daysBetween(start, end) + 1 };
}

/** Where the start of `date` falls across the window, from 0 to 100. */
export function percentOf(date: CalendarDate, window: TimelineWindow): number {
  return (daysBetween(window.start, date) / window.totalDays) * PERCENT;
}

/** Left offset and width of a bar that covers whole days from start to end. */
export function barGeometry(plan: DatedPlan, window: TimelineWindow) {
  const left = percentOf(plan.startDate, window);
  const right = percentOf(addDays(plan.endDate, 1), window);
  return { left, width: right - left };
}

/** Share of an in-progress plan's days already reached, counting today. */
export function elapsedFraction(plan: DatedPlan, today: CalendarDate): number {
  const total = daysBetween(plan.startDate, plan.endDate) + 1;
  const elapsed = daysBetween(plan.startDate, today) + 1;
  return Math.min(Math.max(elapsed / total, 0), 1);
}

/** The first day of each month inside the window, for gridlines and labels. */
export function monthTicks(window: TimelineWindow): MonthTick[] {
  const format = new Intl.DateTimeFormat(MONTH_LABEL_LOCALE, { timeZone: "UTC", month: "short" });
  const ticks: MonthTick[] = [];
  let month = addMonths(monthOf(window.start), 1);
  while (`${month}-01` <= window.end) {
    const date = `${month}-01`;
    ticks.push({
      date,
      label: format.format(new Date(`${date}T00:00:00Z`)),
      percent: percentOf(date, window),
    });
    month = addMonths(month, 1);
  }
  return ticks;
}
