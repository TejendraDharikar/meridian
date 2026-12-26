import type { QueryClient } from "@tanstack/react-query";
import { WORKOUT_WRITE } from "@/features/gym/workout-writes";
import { ENTRY_WRITE } from "@/features/metrics/entry-writes";
import { TRANSACTION_WRITE } from "@/features/money/transaction-writes";
import { ACTIVITY_WRITE } from "@/features/today/activity-writes";
import { OFFLINE_WRITE_KEY } from "@/lib/offline-writes";
import type { Reminders } from "./reminders";

/** Saves that count as logging something. Deleting does not. */
const LOGGING_WRITES: ReadonlySet<unknown> = new Set([
  ACTIVITY_WRITE.create,
  ACTIVITY_WRITE.update,
  TRANSACTION_WRITE.create,
  TRANSACTION_WRITE.update,
  ENTRY_WRITE.save,
  WORKOUT_WRITE.create,
]);

/**
 * Remembers when something was last logged on this phone, so the daily reminder can skip that day.
 * A save made offline counts from when it was made, not from when it is sent.
 */
export function noteLogging(queryClient: QueryClient, reminders: Reminders): void {
  queryClient.getMutationCache().subscribe((event) => {
    if (event.type !== "updated" || event.action.type !== "pending") return;
    const [group, name] = event.mutation.options.mutationKey ?? [];
    if (group !== OFFLINE_WRITE_KEY || !LOGGING_WRITES.has(name)) return;
    reminders.change({ lastLoggedAt: new Date().toISOString() });
  });
}
