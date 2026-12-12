/** A day as `YYYY-MM-DD`, the API's CalendarDate. */
export type CalendarDate = string;

// en-CA formats dates as YYYY-MM-DD.
const ISO_DATE_LOCALE = "en-CA";
const MINUTES_PER_HOUR = 60;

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
