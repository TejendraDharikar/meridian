import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import type { CalendarDate } from "@/lib/calendar-date";

/**
 * The contract's maximum page size. A day rarely holds more than a few dozen activities, so the
 * Today screen loads one page and does not page further.
 */
export const DAY_PAGE_LIMIT = 100;

/** Query-key factory for activities. Every activity query and cache update goes through here. */
export const activityQueries = {
  /** Prefix of every day list, for invalidation after an edit that can move days. */
  allDays: () => ["get", "/v1/activities"] as const,
  allSummaries: () => ["get", "/v1/activities/summary"] as const,
  allRoutines: () => ["get", "/v1/routines"] as const,
  routines: (api: ApiClient) => queryOptions(api.queryHooks.queryOptions("get", "/v1/routines")),
  // Wrapped in TanStack's queryOptions so the key carries the data type for getQueryData.
  day: (api: ApiClient, date: CalendarDate) =>
    queryOptions(
      api.queryHooks.queryOptions("get", "/v1/activities", {
        params: { query: { date, limit: DAY_PAGE_LIMIT } },
      }),
    ),
  summary: (api: ApiClient, date: CalendarDate) =>
    queryOptions(
      api.queryHooks.queryOptions("get", "/v1/activities/summary", {
        params: { query: { date } },
      }),
    ),
};
