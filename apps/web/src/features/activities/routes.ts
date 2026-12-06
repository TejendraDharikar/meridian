import type { CalendarDate } from "@/lib/calendar-date";

export const TODAY_PATH = "/today";
/** The `?date=` of a day other than today. */
export const DAY_PARAM = "date";

/** The Today screen for a day. Today itself keeps the plain URL. */
export function dayPath(date: CalendarDate, today: CalendarDate): string {
  return date === today
    ? TODAY_PATH
    : `${TODAY_PATH}?${new URLSearchParams({ [DAY_PARAM]: date }).toString()}`;
}
