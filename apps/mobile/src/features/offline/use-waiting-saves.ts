import { useIsMutating, useMutationState, useQueryClient } from "@tanstack/react-query";
import { WORKOUT_WRITE } from "@/features/gym/workout-writes";
import { ENTRY_WRITE } from "@/features/metrics/entry-writes";
import { TRANSACTION_WRITE } from "@/features/money/transaction-writes";
import { ACTIVITY_WRITE } from "@/features/today/activity-writes";
import { isOfflineWrite, wasQueuedWhileOffline } from "@/lib/offline-writes";
import { getBodyFieldErrors, getProblemMessage } from "@/lib/problem";

/** How many saves are waiting to reach the server: queued offline or being sent. */
export function useWaitingSaveCount(): number {
  return useIsMutating({ predicate: isOfflineWrite });
}

const SCREEN_BY_SAVE: ReadonlyMap<unknown, string> = new Map([
  ...Object.values(ACTIVITY_WRITE).map((name) => [name, "Today"] as const),
  ...Object.values(TRANSACTION_WRITE).map((name) => [name, "Money"] as const),
  ...Object.values(WORKOUT_WRITE).map((name) => [name, "Gym"] as const),
  ...Object.values(ENTRY_WRITE).map((name) => [name, "Metrics"] as const),
]);

/** The server's explanation: its detail, else its first field error. */
function reasonFor(error: unknown): string {
  const [firstFieldError] = getBodyFieldErrors(error).values();
  return getProblemMessage(error, firstFieldError ?? "The server did not accept it.");
}

export interface RefusedSave {
  mutationId: number;
  /** The tab it was made on, e.g. "Money", so the user knows where to look. */
  screen: string;
  reason: string;
}

/**
 * Saves made offline that the server refused once they were sent, for example because the entry
 * was deleted on another device. Their forms had closed, so they are shown until dismissed.
 */
export function useRefusedSaves() {
  const queryClient = useQueryClient();
  const refused = useMutationState({
    filters: {
      status: "error",
      predicate: (mutation) =>
        isOfflineWrite(mutation) && wasQueuedWhileOffline(mutation.state.variables),
    },
    select: (mutation): RefusedSave => ({
      mutationId: mutation.mutationId,
      screen: SCREEN_BY_SAVE.get(mutation.options.mutationKey?.[1]) ?? "Meridian",
      reason: reasonFor(mutation.state.error),
    }),
  });
  const dismiss = (mutationId: number) => {
    const cache = queryClient.getMutationCache();
    const mutation = cache.getAll().find((candidate) => candidate.mutationId === mutationId);
    if (mutation) cache.remove(mutation);
  };
  return { refused, dismiss };
}
