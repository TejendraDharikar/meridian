import type { MutationOptions, QueryClient } from "@tanstack/react-query";
import { workoutWrites } from "@/features/gym/workout-writes";
import { entryWrites } from "@/features/metrics/entry-writes";
import { transactionWrites } from "@/features/money/transaction-writes";
import { activityWrites } from "@/features/today/activity-writes";
import type { ApiClient } from "@/lib/api-client";

function register<Data, Variables>(
  queryClient: QueryClient,
  write: MutationOptions<Data, Error, Variables>,
): void {
  if (write.mutationKey) queryClient.setMutationDefaults(write.mutationKey, write);
}

/**
 * Registers every save that can wait for a connection (ADR 0028), so saves restored from the
 * phone know how to send themselves. Call before the saved data is restored.
 */
export function registerOfflineWrites(api: ApiClient, queryClient: QueryClient): void {
  const activities = activityWrites(api, queryClient);
  register(queryClient, activities.create);
  register(queryClient, activities.update);
  register(queryClient, activities.delete);
  const transactions = transactionWrites(api, queryClient);
  register(queryClient, transactions.create);
  register(queryClient, transactions.update);
  register(queryClient, transactions.delete);
  register(queryClient, workoutWrites(api, queryClient).create);
  const entries = entryWrites(api, queryClient);
  register(queryClient, entries.save);
  register(queryClient, entries.remove);
}
