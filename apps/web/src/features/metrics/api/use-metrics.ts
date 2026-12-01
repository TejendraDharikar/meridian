"use client";

import { useInfiniteQuery, useQueries } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import { metricQueries } from "./metric-queries";

/** Every metric the user has defined, sorted by name. Fetches all pages; people keep few. */
export function useMetrics() {
  const query = useInfiniteQuery(metricQueries.list(useApiClient()));
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  useEffect(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  return query;
}

/** Recent entries for each metric, in the same order as `metricIds`. */
export function useRecentEntries(metricIds: readonly string[], today: CalendarDate) {
  const api = useApiClient();
  return useQueries({
    queries: metricIds.map((metricId) => metricQueries.recentEntries(api, metricId, today)),
  });
}
