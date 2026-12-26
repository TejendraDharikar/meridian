"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import type { InsightPeriod } from "../types";

/**
 * One week, month or year. It sums up every other screen, so it is always refreshed on opening
 * instead of each screen having to know about it. The last period stays while the next one loads.
 */
export function useInsights(period: InsightPeriod, date: CalendarDate) {
  return useApiClient().queryHooks.useQuery(
    "get",
    "/v1/insights",
    { params: { query: { period, date } } },
    { staleTime: 0, placeholderData: keepPreviousData },
  );
}
