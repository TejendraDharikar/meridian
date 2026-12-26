import { infiniteQueryOptions, queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import type { GymTrendLength, WorkoutPage } from "../types";

const WORKOUTS_PER_PAGE = 10;
/** Page param for the first page, which is requested without a cursor. */
const FIRST_PAGE = "";

/** Query-key factory for the gym. Every gym query and cache update goes through here. */
export const gymQueries = {
  all: () => ["gym"] as const,

  exercises: (api: ApiClient) =>
    queryOptions({
      queryKey: [...gymQueries.all(), "exercises"] as const,
      queryFn: async ({ signal }) => {
        const { data, error } = await api.fetchClient.GET("/v1/exercises", { signal });
        // Throw the problem body itself, as openapi-react-query does, so getProblemMessage works.
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data.items;
      },
    }),

  progress: (api: ApiClient, exerciseId: string) =>
    queryOptions({
      queryKey: [...gymQueries.all(), "progress", exerciseId] as const,
      queryFn: async ({ signal }) => {
        const { data, error } = await api.fetchClient.GET("/v1/exercises/{exerciseId}/progress", {
          signal,
          params: { path: { exerciseId } },
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    }),

  workouts: (api: ApiClient) =>
    infiniteQueryOptions({
      queryKey: [...gymQueries.all(), "workouts"] as const,
      initialPageParam: FIRST_PAGE,
      queryFn: async ({ pageParam, signal }): Promise<WorkoutPage> => {
        const cursor = pageParam === FIRST_PAGE ? {} : { cursor: pageParam };
        const { data, error } = await api.fetchClient.GET("/v1/workouts", {
          signal,
          params: { query: { limit: WORKOUTS_PER_PAGE, ...cursor } },
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
      getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
    }),

  templates: (api: ApiClient) =>
    queryOptions({
      queryKey: [...gymQueries.all(), "templates"] as const,
      queryFn: async ({ signal }) => {
        const { data, error } = await api.fetchClient.GET("/v1/workout-templates", { signal });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data.items;
      },
    }),

  trend: (api: ApiClient, weeks: GymTrendLength) =>
    queryOptions({
      queryKey: [...gymQueries.all(), "trend", weeks] as const,
      queryFn: async ({ signal }) => {
        const { data, error } = await api.fetchClient.GET("/v1/gym/trend", {
          signal,
          params: { query: { weeks } },
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    }),
};
