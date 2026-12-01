import type { CalendarDate } from "@/lib/calendar-date";
import type { MetricEntryPage } from "./types";

/** Marks an entry made in the browser that the server has not confirmed yet. */
const PENDING_ID_PREFIX = "pending-";

/**
 * The page with one day's value set, as the server will report it: an existing day keeps its id
 * and gets the new value, a new day is inserted in date order.
 */
export function withSavedEntry(
  page: MetricEntryPage,
  metricId: string,
  date: CalendarDate,
  value: number,
  now: Date = new Date(),
): MetricEntryPage {
  const timestamp = now.toISOString();
  const existing = page.items.find((entry) => entry.date === date);
  const saved = existing
    ? { ...existing, value, updatedAt: timestamp }
    : {
        id: `${PENDING_ID_PREFIX}${date}`,
        metricId,
        date,
        value,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
  const others = page.items.filter((entry) => entry.date !== date);
  const items = [...others, saved].sort((a, b) => (a.date < b.date ? -1 : 1));
  return { ...page, items };
}
