// Copied from apps/web/src/features/activities/routine-labels.ts. Keep the two the same; share them
// on a third copy.

const DISPLAY_LOCALE = "en-GB";
const EVERY_DAY_COUNT = 7;
const WORKING_DAYS = [1, 2, 3, 4, 5];
const WEEKEND = [6, 7];
// 2024-01-01 was a Monday, so day n of that week is ISO weekday n.
const A_MONDAY = Date.UTC(2024, 0, 1);
const MS_PER_DAY = 86_400_000;

function sameDays(a: readonly number[], b: readonly number[]): boolean {
  return a.length === b.length && a.every((day, index) => day === b[index]);
}

/** "Mon", "Tue" … for an ISO weekday, in the app's locale. */
export function shortWeekday(isoWeekday: number): string {
  return new Intl.DateTimeFormat(DISPLAY_LOCALE, { timeZone: "UTC", weekday: "short" }).format(
    new Date(A_MONDAY + (isoWeekday - 1) * MS_PER_DAY),
  );
}

/** "Every day", "Weekdays", "Weekends" or the days themselves, e.g. "Mon, Wed, Fri". */
export function describeWeekdays(weekdays: readonly number[]): string {
  const sorted = [...weekdays].sort((a, b) => a - b);
  if (sorted.length === EVERY_DAY_COUNT) return "Every day";
  if (sameDays(sorted, WORKING_DAYS)) return "Weekdays";
  if (sameDays(sorted, WEEKEND)) return "Weekends";
  return sorted.map(shortWeekday).join(", ");
}
