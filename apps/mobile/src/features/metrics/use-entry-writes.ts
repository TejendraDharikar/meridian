import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { CalendarDate } from "@/lib/dates";
import { isOfflineWrite, sendOrQueue, type SendOrQueueCallbacks } from "@/lib/offline-writes";
import { useServices } from "@/lib/services";
import { entryWrites } from "./entry-writes";
import { type PendingEntryWrite, readPendingEntryWrite } from "./pending-entry-writes";

function useEntryWrites() {
  const { api } = useServices();
  return entryWrites(api, useQueryClient());
}

/**
 * Sets one day's value. It shows at once, because the cards include waiting saves; if the server
 * refuses it, it drops out again and `isError` says so.
 */
export function useSaveEntry(metricId: string) {
  const mutation = useMutation(useEntryWrites().save);
  return {
    ...mutation,
    save: (date: CalendarDate, value: number, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, { params: { path: { metricId, date } }, body: { value } }, callbacks);
    },
  };
}

/** Removes one day's value; it comes back if the server refuses. */
export function useRemoveEntry(metricId: string) {
  const mutation = useMutation(useEntryWrites().remove);
  return {
    ...mutation,
    remove: (date: CalendarDate) => {
      sendOrQueue(mutation, { params: { path: { metricId, date } } });
    },
  };
}

/** Values not yet confirmed by the server, oldest first: queued offline or being sent. */
export function usePendingEntryWrites(): PendingEntryWrite[] {
  const writes = useMutationState({
    filters: { status: "pending", predicate: isOfflineWrite },
    select: (mutation) =>
      readPendingEntryWrite(
        mutation.options.mutationKey?.[1],
        mutation.state.variables,
        mutation.state.submittedAt,
      ),
  });
  return useMemo(() => writes.filter((write) => write !== undefined), [writes]);
}
