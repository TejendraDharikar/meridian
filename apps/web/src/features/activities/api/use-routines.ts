"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarDate } from "@/lib/calendar-date";
import { activityQueries } from "./activity-queries";

export function useRoutines() {
  return useQuery(activityQueries.routines(useApiClient()));
}

/**
 * Adds each active routine due on the day to its activities, then refreshes that day. Only today
 * and later days take routines (ADR 0023), so a past day is left alone.
 */
function useApplyRoutines(date: CalendarDate, today: CalendarDate) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      if (date < today) return 0;
      const { data, error } = await api.fetchClient.POST("/v1/routines/apply", {
        body: { date },
      });
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      return data.added;
    },
    onSuccess: async (added) => {
      if (added === 0) return;
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: activityQueries.allDays() }),
        queryClient.invalidateQueries({ queryKey: activityQueries.allSummaries() }),
      ]);
    },
  });
}

/** Applies routines to the shown day when it opens. A failure is quiet: the next open retries. */
export function useApplyRoutinesOnOpen(date: CalendarDate, today: CalendarDate) {
  const { mutate } = useApplyRoutines(date, today);
  useEffect(() => {
    mutate();
  }, [mutate, date]);
}

/** After a routine changes, refresh the list and apply to the shown day: a new one may be due. */
function useAfterRoutineChange(date: CalendarDate, today: CalendarDate) {
  const queryClient = useQueryClient();
  const applyRoutines = useApplyRoutines(date, today);
  return async () => {
    await queryClient.invalidateQueries({ queryKey: activityQueries.allRoutines() });
    await applyRoutines.mutateAsync();
  };
}

export function useCreateRoutine(date: CalendarDate, today: CalendarDate) {
  const afterChange = useAfterRoutineChange(date, today);
  return useApiClient().queryHooks.useMutation("post", "/v1/routines", { onSuccess: afterChange });
}

export function useUpdateRoutine(date: CalendarDate, today: CalendarDate) {
  const afterChange = useAfterRoutineChange(date, today);
  return useApiClient().queryHooks.useMutation("patch", "/v1/routines/{routineId}", {
    onSuccess: afterChange,
  });
}

export function useDeleteRoutine(date: CalendarDate, today: CalendarDate) {
  const afterChange = useAfterRoutineChange(date, today);
  return useApiClient().queryHooks.useMutation("delete", "/v1/routines/{routineId}", {
    onSuccess: afterChange,
  });
}

export function usePauseRoutine(date: CalendarDate, today: CalendarDate) {
  const afterChange = useAfterRoutineChange(date, today);
  return useApiClient().queryHooks.useMutation("post", "/v1/routines/{routineId}/pause", {
    onSuccess: afterChange,
  });
}

export function useResumeRoutine(date: CalendarDate, today: CalendarDate) {
  const afterChange = useAfterRoutineChange(date, today);
  return useApiClient().queryHooks.useMutation("post", "/v1/routines/{routineId}/resume", {
    onSuccess: afterChange,
  });
}
