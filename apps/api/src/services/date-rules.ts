import { ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, isCalendarDate } from "../lib/calendar-date.js";

/**
 * The contract checks the `YYYY-MM-DD` shape but accepts impossible days such as `2026-02-30`,
 * which the database would reject with a server error. `path` names the field, for example `/query/date`.
 */
export function requireCalendarDate(value: string, path: string): CalendarDate {
  if (!isCalendarDate(value)) {
    throw new ValidationError("Not a real calendar day", [
      { path, message: "Enter a real date as YYYY-MM-DD" },
    ]);
  }
  return value;
}
