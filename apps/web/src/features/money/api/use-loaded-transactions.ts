"use client";

import { type InfiniteData, useQueryClient } from "@tanstack/react-query";
import type { Transaction, TransactionPage } from "../types";
import { moneyQueries } from "./money-queries";

/**
 * Reads the transactions of every month opened lately, from the data already on this device
 * (ADR 0025). It asks the API for nothing.
 */
export function useLoadedTransactions(): () => Transaction[] {
  const queryClient = useQueryClient();
  return () =>
    queryClient
      .getQueriesData<InfiniteData<TransactionPage>>({ queryKey: moneyQueries.allTransactions() })
      .flatMap(([, data]) => data?.pages.flatMap((page) => page.items) ?? []);
}
