import type { components } from "@meridian/contract";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { addDays, type CalendarDate } from "@/lib/dates";
import { loadAllPages, MAX_PAGE_SIZE } from "@/lib/pages";
import { useServices } from "@/lib/services";
import { STREAK_WINDOW_DAYS } from "./goals";
import { metricKeys } from "./metric-keys";
import { withPendingEntryWrites } from "./pending-entry-writes";
import type { Metric } from "./types";
import { usePendingEntryWrites } from "./use-entry-writes";

type Schemas = components["schemas"];

/** Every metric the user has defined, sorted by name. */
export function useMetrics() {
  const { api } = useServices();
  return useQuery({
    queryKey: metricKeys.list,
    queryFn: () =>
      loadAllPages(async (query) =>
        dataOrThrow(await api.GET("/v1/metrics", { params: { query } })),
      ),
  });
}

/** The oldest day whose value is loaded: the first one of the 90 a streak can count (ADR 0029). */
export function firstLoadedDay(today: CalendarDate): CalendarDate {
  return addDays(today, 1 - STREAK_WINDOW_DAYS);
}

/** Each metric's recent values, in the order of `metricIds`, with waiting saves laid over them. */
export function useRecentEntries(metricIds: readonly string[], today: CalendarDate | undefined) {
  const { api } = useServices();
  const writes = usePendingEntryWrites();
  const queries = useQueries({
    queries: metricIds.map((metricId) => ({
      queryKey: metricKeys.entries(metricId),
      enabled: today !== undefined,
      queryFn: async () => {
        const to = today ?? "";
        // One page holds every day of the window.
        const query = { from: firstLoadedDay(to), to, limit: MAX_PAGE_SIZE };
        const params = { path: { metricId }, query };
        return dataOrThrow(await api.GET("/v1/metrics/{metricId}/entries", { params })).items;
      },
    })),
  });
  return metricIds.map((metricId, index) => {
    const query = queries[index];
    return {
      entries: query?.data && withPendingEntryWrites(query.data, writes, metricId),
      hasLoadError: query?.isError ?? false,
      /** False when offline without a saved copy: there is nothing to wait for. */
      isLoading: query?.isLoading ?? false,
    };
  });
}

export function useInvalidateMetrics() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: metricKeys.all });
}

// The changes below need a connection; only logging and removing values can wait
// (entry-writes.ts).

export type MetricDetails = Pick<Metric, "name" | "unit" | "goalMin" | "goalMax">;

export function useCreateMetric() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateMetrics(),
    mutationFn: async ({ unit, ...details }: MetricDetails) => {
      const body: Schemas["CreateMetricRequest"] = { ...details, ...(unit ? { unit } : {}) };
      return dataOrThrow(await api.POST("/v1/metrics", { body }));
    },
  });
}

export function useUpdateMetric(metricId: string) {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateMetrics(),
    mutationFn: async (body: MetricDetails) =>
      dataOrThrow(
        await api.PATCH("/v1/metrics/{metricId}", { params: { path: { metricId } }, body }),
      ),
  });
}

/** Deletes a metric with all its values. */
export function useDeleteMetric() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateMetrics(),
    mutationFn: async (metricId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/metrics/{metricId}", { params: { path: { metricId } } }),
      );
    },
  });
}
