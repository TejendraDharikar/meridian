import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import type { CalendarDate } from "@/lib/calendar-date";
import { firstDayOfRange, LONGEST_TREND_RANGE } from "../trend-chart";
import type { MetricEntryPage, MetricPage } from "../types";

/** The contract's maximum page size. It also holds every day of the longest chart range. */
export const METRIC_PAGE_LIMIT = 100;
/** Page param for the first page, which is requested without a cursor. */
const FIRST_PAGE = "";

/** Query-key factory for metrics. Every metric query and cache update goes through here. */
export const metricQueries = {
  all: () => ["get", "/v1/metrics"] as const,
  list: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: [...metricQueries.all(), { limit: METRIC_PAGE_LIMIT }] as const,
      initialPageParam: FIRST_PAGE,
      queryFn: async ({ pageParam, signal }): Promise<MetricPage> => {
        const cursor = pageParam === FIRST_PAGE ? {} : { cursor: pageParam };
        const { data, error } = await api.fetchClient.GET("/v1/metrics", {
          signal,
          params: { query: { limit: METRIC_PAGE_LIMIT, ...cursor } },
        });
        // Throw the problem body itself, as openapi-react-query does, so getProblemMessage works.
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),

  allEntries: () => ["get", "/v1/metrics/{metricId}/entries"] as const,
  /**
   * The longest chart range of entries, ending today. One request (90 days fit in one page) feeds
   * the card, the chart at every range and the history list.
   */
  recentEntries: (api: ApiClient, metricId: string, today: CalendarDate) => {
    const from = firstDayOfRange(today, LONGEST_TREND_RANGE);
    return queryOptions({
      queryKey: [...metricQueries.allEntries(), { metricId, from, to: today }] as const,
      queryFn: async ({ signal }): Promise<MetricEntryPage> => {
        const { data, error } = await api.fetchClient.GET("/v1/metrics/{metricId}/entries", {
          signal,
          params: {
            path: { metricId },
            query: { from, to: today, limit: METRIC_PAGE_LIMIT },
          },
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    });
  },
};
