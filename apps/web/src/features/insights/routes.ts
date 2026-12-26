import type { CalendarDate } from "@/lib/calendar-date";

export const INSIGHTS_PATH = "/insights";
/** The `?week=` to open on: any day in it. */
export const WEEK_PARAM = "week";

export function insightsWeekPath(day: CalendarDate): string {
  return `${INSIGHTS_PATH}?${new URLSearchParams({ [WEEK_PARAM]: day }).toString()}`;
}
