import type { components } from "@meridian/contract";
import { useMutation, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { addDays, type CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { STREAK_WINDOW_DAYS } from "./goals";
import { metricKeys } from "./metric-keys";
import { withPendingEntryWrites } from "./pending-entry-writes";
import type { Metric } from "./types";
import { usePendingEntryWrites } from "./use-entry-writes";

type Schemas = components["schemas"];

/** The contract's maximum page size, which also holds every day of the streak window. */
const PAGE_SIZE = 100;

async function loadAllMetrics(api: ApiClient): Promise<Metric[]> {
  const metrics: Metric[] = [];
  let cursor: string | undefined;
  do {
    const query = { limit: PAGE_SIZE, ...(cursor === undefined ? {} : { cursor }) };
    const page = dataOrThrow(await api.GET("/v1/metrics", { params: { query } }));
    metrics.push(...page.items);
    cursor = page.nextCursor ?? undefined;
  } while (cursor !== undefined);
  return metrics;
}

/** Every metric the user has defined, sorted by name. Loads all pages; people keep few. */
export function useMetrics() {
  const { api } = useServices();
  return useQuery({ queryKey: metricKeys.list, queryFn: () => loadAllMetrics(api) });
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
        const query = { from: firstLoadedDay(to), to, limit: PAGE_SIZE };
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
