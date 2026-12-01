import { infiniteQueryOptions } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import type { ProjectPage } from "../types";

/** The contract's maximum page size; the board loads every page so positions are complete. */
export const PROJECT_PAGE_LIMIT = 100;
/** Page param for the first page, which is requested without a cursor. */
const FIRST_PAGE = "";

/** Query-key factory for projects. Every project query and cache update goes through here. */
export const projectQueries = {
  all: () => ["get", "/v1/projects"] as const,
  board: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: [...projectQueries.all(), { limit: PROJECT_PAGE_LIMIT }] as const,
      initialPageParam: FIRST_PAGE,
      queryFn: async ({ pageParam, signal }): Promise<ProjectPage> => {
        const cursor = pageParam === FIRST_PAGE ? {} : { cursor: pageParam };
        const { data, error } = await api.fetchClient.GET("/v1/projects", {
          signal,
          params: { query: { limit: PROJECT_PAGE_LIMIT, ...cursor } },
        });
        // Throw the problem body itself, as openapi-react-query does, so getProblemMessage works.
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),
};
