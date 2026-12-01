"use client";

import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { CalendarMonth } from "@/lib/calendar-date";
import type { TrendLength } from "../types";
import { moneyQueries } from "./money-queries";

export function useMonthlySummary(month: CalendarMonth) {
  return useQuery(moneyQueries.summary(useApiClient(), month));
}

export function useSpendByCategory(month: CalendarMonth) {
  return useQuery(moneyQueries.spendByCategory(useApiClient(), month));
}

/** Income and spending month by month over the `months` months ending with `month`. */
export function useMoneyTrend(month: CalendarMonth, months: TrendLength) {
  return useQuery(moneyQueries.trend(useApiClient(), month, months));
}

/** Every budget with what was spent against it in the month. */
export function useBudgets(month: CalendarMonth) {
  return useQuery(moneyQueries.budgets(useApiClient(), month));
}

/** Page param for the first page, which is requested without a cursor. */
const FIRST_PAGE = "";

/**
 * A month's transactions, newest first, one cursor page at a time. Built on TanStack directly:
 * openapi-react-query's helper sends `cursor=0` for the first page, which the API rightly rejects.
 */
export function useMonthTransactions(month: CalendarMonth) {
  const api = useApiClient();
  const init = moneyQueries.monthTransactionsInit(month);
  return useInfiniteQuery({
    queryKey: [...moneyQueries.allTransactions(), init],
    initialPageParam: FIRST_PAGE,
    queryFn: async ({ pageParam, signal }) => {
      const cursor = pageParam === FIRST_PAGE ? {} : { cursor: pageParam };
      const { data, error } = await api.fetchClient.GET("/v1/transactions", {
        signal,
        params: { query: { ...init.params.query, ...cursor } },
      });
      // Throw the problem body itself, as openapi-react-query does, so getProblemMessage works.
      // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
      if (error) throw error;
      return data;
    },
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
}
