import {
  onlineManager,
  useMutation,
  useMutationState,
  useQueryClient,
} from "@tanstack/react-query";
import { useMemo } from "react";
import type { CalendarDate } from "@/lib/dates";
import { isOfflineWrite, sendOrQueue, type SendOrQueueCallbacks } from "@/lib/offline-writes";
import { useServices } from "@/lib/services";
import {
  activityWrites,
  type NewActivityBody,
  type UpdateActivityVariables,
} from "./activity-writes";
import {
  readPendingActivityWrite,
  withPendingActivityWrites,
  type PendingActivityWrite,
} from "./pending-activity-writes";
import { type Activity, useLoadedActivities } from "./use-today";

/** Today's saves, which wait for a connection when offline (ADR 0028). */
function useActivityWrites() {
  const { api } = useServices();
  return activityWrites(api, useQueryClient());
}

/**
 * Adds an activity. It shows at once, because the list includes waiting saves; offline it is
 * queued and the form closes. The ID comes from the form, once per draft, so pressing Add again
 * after a failure cannot add twice.
 */
export function useAddActivity() {
  const mutation = useMutation(useActivityWrites().create);
  return {
    ...mutation,
    save: (body: NewActivityBody, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, { body }, callbacks);
    },
  };
}

/**
 * Ticks an activity done or not done. The tick shows at once, because the list includes waiting
 * saves; if the server refuses it, it drops out again and `isError` says so.
 */
export function useTickActivity() {
  const mutation = useMutation(useActivityWrites().update);
  return {
    ...mutation,
    tick: async (activity: Activity, isDone: boolean): Promise<void> => {
      const variables = { params: { path: { activityId: activity.id } }, body: { isDone } };
      if (!onlineManager.isOnline()) {
        sendOrQueue(mutation, variables);
        return;
      }
      try {
        // mutateAsync, not mutate: quick ticks on several rows share this hook, and each must
        // settle even after a later tick took over the hook's state.
        await mutation.mutateAsync(variables);
      } catch {
        // Shown by the screen through `isError`.
      }
    },
  };
}

/** Changes an activity's title, minutes, category and day. Offline it is queued and the form closes. */
export function useEditActivity() {
  const mutation = useMutation(useActivityWrites().update);
  return {
    ...mutation,
    save: (
      activity: Activity,
      changes: UpdateActivityVariables["body"],
      callbacks?: SendOrQueueCallbacks,
    ) => {
      sendOrQueue(
        mutation,
        { params: { path: { activityId: activity.id } }, body: changes },
        callbacks,
      );
    },
  };
}

/**
 * Deletes an activity. It goes from the list at once, because the list includes waiting saves,
 * and comes back if the server refuses.
 */
export function useDeleteActivity() {
  const mutation = useMutation(useActivityWrites().delete);
  return {
    ...mutation,
    remove: (activity: Activity) => {
      sendOrQueue(mutation, { params: { path: { activityId: activity.id } } });
    },
  };
}

/** Activity saves not yet confirmed by the server, oldest first: queued offline or being sent. */
function usePendingActivityWrites(): PendingActivityWrite[] {
  const writes = useMutationState({
    filters: { status: "pending", predicate: isOfflineWrite },
    select: (mutation) =>
      readPendingActivityWrite(
        mutation.options.mutationKey?.[1],
        mutation.state.variables,
        mutation.state.submittedAt,
      ),
  });
  return useMemo(() => writes.filter((write) => write !== undefined), [writes]);
}

/** A day's loaded activities with every waiting save laid over them. */
export function useActivitiesWithWaitingSaves(
  date: CalendarDate | undefined,
  items: readonly Activity[] | undefined,
): Activity[] | undefined {
  const writes = usePendingActivityWrites();
  const loadedActivities = useLoadedActivities();
  return useMemo(() => {
    if (!items || !date) return undefined;
    const known = new Map(loadedActivities().map((activity) => [activity.id, activity]));
    return withPendingActivityWrites(items, writes, date, known);
  }, [items, writes, date, loadedActivities]);
}
