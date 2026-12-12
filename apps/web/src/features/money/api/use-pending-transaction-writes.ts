"use client";

import { type InfiniteData, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { CalendarMonth } from "@/lib/calendar-date";
import { isOfflineWrite } from "@/lib/offline-writes";
import {
  type PendingTransactionWrite,
  readPendingTransactionWrite,
  waitingTransactionIds,
  withPendingTransactionWrites,
} from "../pending-transaction-writes";
import type { Transaction } from "../types";
import { moneyQueries } from "./money-queries";

type TransactionPages = InfiniteData<{ items: Transaction[] }>;

/** Transaction saves not yet confirmed by the server, oldest first: queued offline or being sent. */
function usePendingTransactionWrites(): PendingTransactionWrite[] {
  const writes = useMutationState({
    filters: { status: "pending", predicate: isOfflineWrite },
    select: (mutation) =>
      readPendingTransactionWrite(
        mutation.options.mutationKey?.[1],
        mutation.state.variables,
        mutation.state.submittedAt,
      ),
  });
  return useMemo(() => writes.filter((write) => write !== undefined), [writes]);
}

/**
 * A month's loaded transactions with every waiting save laid over them (ADR 0025, step 4), and
 * the IDs of those still waiting, for their "Waiting to send" label.
 */
export function useTransactionsWithWaitingSaves(
  month: CalendarMonth,
  items: readonly Transaction[] | undefined,
) {
  const queryClient = useQueryClient();
  const writes = usePendingTransactionWrites();
  return useMemo(() => {
    if (!items) return undefined;
    const cached = queryClient
      .getQueriesData<TransactionPages>({ queryKey: moneyQueries.allTransactions() })
      .flatMap(([, data]) => data?.pages.flatMap((page) => page.items) ?? []);
    const known = new Map(cached.map((transaction) => [transaction.id, transaction]));
    return {
      items: withPendingTransactionWrites(items, writes, month, known),
      waitingIds: waitingTransactionIds(writes),
    };
  }, [items, writes, month, queryClient]);
}
