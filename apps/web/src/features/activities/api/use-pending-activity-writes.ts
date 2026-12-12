"use client";

import { useMutationState } from "@tanstack/react-query";
import { useMemo } from "react";
import { isOfflineWrite } from "@/lib/offline-writes";
import { type PendingActivityWrite, readPendingActivityWrite } from "../pending-activity-writes";

/** Activity saves not yet confirmed by the server, oldest first: queued offline or being sent. */
export function usePendingActivityWrites(): PendingActivityWrite[] {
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
