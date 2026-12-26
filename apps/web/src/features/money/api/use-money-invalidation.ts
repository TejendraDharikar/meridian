"use client";

import { type QueryClient, useQueryClient } from "@tanstack/react-query";
import { moneyQueries } from "./money-queries";

/**
 * Refetches every transaction list, total and budget, e.g. after an edit that can move months.
 * Budgets are included because their spending comes from the transactions.
 */
export function refreshMoney(queryClient: QueryClient) {
  return Promise.all(
    [
      moneyQueries.allTransactions(),
      moneyQueries.allSummaries(),
      moneyQueries.allSpendByCategory(),
      moneyQueries.allBudgets(),
      moneyQueries.allTrends(),
      moneyQueries.allInsights(),
    ].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
  );
}

export function useInvalidateMoney() {
  const queryClient = useQueryClient();
  return () => refreshMoney(queryClient);
}
