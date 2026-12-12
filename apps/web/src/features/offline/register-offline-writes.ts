import type { MutationOptions, QueryClient } from "@tanstack/react-query";
import { activityWrites } from "@/features/activities/api/activity-writes";
import { transactionWrites } from "@/features/money/api/transaction-writes";
import type { ApiClient } from "@/lib/api-client";

function register<Data, Variables>(
  queryClient: QueryClient,
  write: MutationOptions<Data, Error, Variables>,
): void {
  if (write.mutationKey) queryClient.setMutationDefaults(write.mutationKey, write);
}

/**
 * Registers every save that can wait for a connection, Today's and Money's (ADR 0025, step 4), so
 * saves restored from the device know how to send themselves. Call before restoring saved data.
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
}
