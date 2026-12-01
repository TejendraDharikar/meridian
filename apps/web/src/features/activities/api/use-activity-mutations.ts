"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import { tickInPage, tickInSummary } from "../optimistic-tick";
import type { Activity } from "../types";
import { activityQueries } from "./activity-queries";

/** Refetches every day list and summary: an edit can move an activity to another day. */
function useInvalidateActivities() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: activityQueries.allDays() }),
      queryClient.invalidateQueries({ queryKey: activityQueries.allSummaries() }),
    ]);
}

export function useCreateActivity() {
  const invalidate = useInvalidateActivities();
  return useApiClient().queryHooks.useMutation("post", "/v1/activities", {
    onSuccess: invalidate,
  });
}

export function useUpdateActivity() {
  const invalidate = useInvalidateActivities();
  return useApiClient().queryHooks.useMutation("patch", "/v1/activities/{activityId}", {
    onSuccess: invalidate,
  });
}

export function useDeleteActivity() {
  const invalidate = useInvalidateActivities();
  return useApiClient().queryHooks.useMutation("delete", "/v1/activities/{activityId}", {
    onSuccess: invalidate,
  });
}

/** Moves every activity not done on one day to another, e.g. yesterday's onto today. */
export function useMoveUnfinished() {
  const invalidate = useInvalidateActivities();
  return useApiClient().queryHooks.useMutation("post", "/v1/activities/move-unfinished", {
    onSuccess: invalidate,
  });
}

/**
 * Ticks an activity done or not done. The list and the progress ring update at once; if the
 * request fails both roll back, and either way the day is refetched to match the server.
 */
export function useTickActivity(date: CalendarDate) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const dayKey = activityQueries.day(api, date).queryKey;
  const summaryKey = activityQueries.summary(api, date).queryKey;

  const mutation = api.queryHooks.useMutation("patch", "/v1/activities/{activityId}", {
    onMutate: async ({ params, body }) => {
      const previousDay = queryClient.getQueryData(dayKey);
      const previousSummary = queryClient.getQueryData(summaryKey);
      const activity = previousDay?.items.find((item) => item.id === params.path.activityId);
      const isDone = body.isDone;
      // Write first so the checkbox never snaps back while a refetch is being cancelled.
      if (previousDay && activity && isDone !== undefined) {
        queryClient.setQueryData(dayKey, tickInPage(previousDay, activity.id, isDone));
        if (previousSummary) {
          queryClient.setQueryData(summaryKey, tickInSummary(previousSummary, activity, isDone));
        }
      }
      // Stop refetches already in flight from overwriting the tick. `revert: false` keeps the
      // optimistic data instead of restoring what the cache held when that refetch started.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: dayKey }, { revert: false }),
        queryClient.cancelQueries({ queryKey: summaryKey }, { revert: false }),
      ]);
      return { previousDay, previousSummary };
    },
    onError: (_error, _variables, context) => {
      if (context?.previousDay) queryClient.setQueryData(dayKey, context.previousDay);
      if (context?.previousSummary) queryClient.setQueryData(summaryKey, context.previousSummary);
    },
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: dayKey }),
        queryClient.invalidateQueries({ queryKey: summaryKey }),
      ]),
  });

  return {
    ...mutation,
    /** Resolves once the tick is saved or rolled back; failures surface through `isError`. */
    tick: async (activity: Activity, isDone: boolean): Promise<void> => {
      try {
        await mutation.mutateAsync({
          params: { path: { activityId: activity.id } },
          body: { isDone },
        });
      } catch {
        // Already rolled back in onError and shown by the list through `isError`.
      }
    },
  };
}
