"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import { withSavedEntry } from "../optimistic-entry";
import { metricQueries } from "./metric-queries";

function useInvalidateMetrics() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: metricQueries.all() });
}

export function useCreateMetric() {
  const invalidate = useInvalidateMetrics();
  return useApiClient().queryHooks.useMutation("post", "/v1/metrics", { onSuccess: invalidate });
}

export function useUpdateMetric() {
  const invalidate = useInvalidateMetrics();
  return useApiClient().queryHooks.useMutation("patch", "/v1/metrics/{metricId}", {
    onSuccess: invalidate,
  });
}

/** Deleting a metric also drops its cached entries, which the server deleted with it. */
export function useDeleteMetric() {
  const queryClient = useQueryClient();
  return useApiClient().queryHooks.useMutation("delete", "/v1/metrics/{metricId}", {
    onSuccess: async (_data, { params }) => {
      // Object parts of a query key match partially, so this covers every range of this metric.
      queryClient.removeQueries({
        queryKey: [...metricQueries.allEntries(), { metricId: params.path.metricId }],
      });
      await queryClient.invalidateQueries({ queryKey: metricQueries.all() });
    },
  });
}

/**
 * Sets one day's value. The card, chart and history update at once; a failure rolls back, and
 * either way the entries are refetched to match the server.
 */
export function useSaveEntry(metricId: string, today: CalendarDate) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const entriesKey = metricQueries.recentEntries(api, metricId, today).queryKey;

  const mutation = api.queryHooks.useMutation("put", "/v1/metrics/{metricId}/entries/{date}", {
    onMutate: async ({ params, body }) => {
      const previous = queryClient.getQueryData(entriesKey);
      if (previous) {
        queryClient.setQueryData(
          entriesKey,
          withSavedEntry(previous, metricId, params.path.date, body.value),
        );
      }
      // revert: false keeps the optimistic data if a refetch was already running.
      await queryClient.cancelQueries({ queryKey: entriesKey }, { revert: false });
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (context?.previous) queryClient.setQueryData(entriesKey, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: entriesKey }),
  });

  return {
    ...mutation,
    /** Resolves true once saved, false once rolled back; failures also surface through `isError`. */
    save: async (date: CalendarDate, value: number): Promise<boolean> => {
      try {
        await mutation.mutateAsync({ params: { path: { metricId, date } }, body: { value } });
        return true;
      } catch {
        return false;
      }
    },
  };
}

export function useDeleteEntry(metricId: string, today: CalendarDate) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return api.queryHooks.useMutation("delete", "/v1/metrics/{metricId}/entries/{date}", {
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: metricQueries.recentEntries(api, metricId, today).queryKey,
      }),
  });
}
