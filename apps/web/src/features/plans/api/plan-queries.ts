import { infiniteQueryOptions } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import type { PlanPage } from "../types";

/**
 * The contract's maximum page size. People keep tens of plans, not hundreds, so the timeline
 * usually needs one page; "Load more" covers the rest.
 */
export const PLAN_PAGE_LIMIT = 100;
/** Page param for the first page, which is requested without a cursor. */
const FIRST_PAGE = "";

/** Query-key factory for plans. Every plan query and cache update goes through here. */
export const planQueries = {
  all: () => ["get", "/v1/plans"] as const,
  /**
   * Every plan by start date. Status filters are applied in the browser so the pills switch
   * instantly and can show counts.
   */
  list: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: [...planQueries.all(), { limit: PLAN_PAGE_LIMIT }] as const,
      initialPageParam: FIRST_PAGE,
      queryFn: async ({ pageParam, signal }): Promise<PlanPage> => {
        const cursor = pageParam === FIRST_PAGE ? {} : { cursor: pageParam };
        const { data, error } = await api.fetchClient.GET("/v1/plans", {
          signal,
          params: { query: { limit: PLAN_PAGE_LIMIT, ...cursor } },
        });
        // Throw the problem body itself, as openapi-react-query does, so getProblemMessage works.
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),
};
