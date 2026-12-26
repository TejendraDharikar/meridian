import type { components } from "@meridian/contract";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { useIsOffline } from "@/lib/connection";
import type { CalendarDate } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { ALL_DAYS_KEY } from "./use-today";

type Schemas = components["schemas"];
export type Routine = Schemas["Routine"];

const ROUTINES_KEY = ["routines"] as const;

/** The day on screen. Only today and later days take routines (ADR 0023). */
export interface ShownDay {
  date: CalendarDate;
  today: CalendarDate;
}

export function useRoutines() {
  const { api } = useServices();
  return useQuery({
    queryKey: ROUTINES_KEY,
    queryFn: async () => dataOrThrow(await api.GET("/v1/routines")).items,
  });
}

export function useInvalidateRoutines() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ROUTINES_KEY });
}

/** Adds the routines due on a day to its activities. The server adds each at most once a day. */
export function useApplyRoutines() {
  const { api } = useServices();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ date, today }: ShownDay) => {
      if (date < today) return 0;
      return dataOrThrow(await api.POST("/v1/routines/apply", { body: { date } })).added;
    },
    onSuccess: async (added) => {
      if (added > 0) await queryClient.invalidateQueries({ queryKey: ALL_DAYS_KEY });
    },
  });
}

/**
 * Applies routines to each day as it is shown, and when the connection returns. A failure is quiet:
 * the next time tries again.
 */
export function useApplyRoutinesOnOpen(
  date: CalendarDate | undefined,
  today: CalendarDate | undefined,
) {
  const { mutate } = useApplyRoutines();
  const isOffline = useIsOffline();
  useEffect(() => {
    if (date && today && !isOffline) mutate({ date, today });
  }, [mutate, date, today, isOffline]);
}

/**
 * Refreshes the list after a change, then applies routines to the shown day: a new one may be due.
 * The change itself is saved by then, so a failure here must not look like the change failed.
 */
function useAfterRoutineChange(day: ShownDay) {
  const invalidateRoutines = useInvalidateRoutines();
  const applyRoutines = useApplyRoutines();
  return async () => {
    await invalidateRoutines();
    applyRoutines.mutate(day);
  };
}

// Changes to routines need a connection (ADR 0043).

export function useCreateRoutine(day: ShownDay) {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRoutineChange(day),
    mutationFn: async (body: Schemas["CreateRoutineRequest"]) =>
      dataOrThrow(await api.POST("/v1/routines", { body })),
  });
}

interface RoutineChange {
  routineId: string;
  body: Schemas["UpdateRoutineRequest"];
}

export function useUpdateRoutine(day: ShownDay) {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRoutineChange(day),
    mutationFn: async ({ routineId, body }: RoutineChange) =>
      dataOrThrow(
        await api.PATCH("/v1/routines/{routineId}", { params: { path: { routineId } }, body }),
      ),
  });
}

export function useDeleteRoutine(day: ShownDay) {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRoutineChange(day),
    mutationFn: async (routineId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/routines/{routineId}", { params: { path: { routineId } } }),
      );
    },
  });
}

export function usePauseRoutine(day: ShownDay) {
  const { api } = useServices();
  return useMutation({
    onSuccess: useAfterRoutineChange(day),
    mutationFn: async ({ routineId, isPaused }: { routineId: string; isPaused: boolean }) => {
      const options = { params: { path: { routineId } } };
      return dataOrThrow(
        isPaused
          ? await api.POST("/v1/routines/{routineId}/pause", options)
          : await api.POST("/v1/routines/{routineId}/resume", options),
      );
    },
  });
}
