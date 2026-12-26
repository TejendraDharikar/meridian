import { queryOptions } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import type { CalendarMonth } from "@/lib/calendar-date";
import { monthRange } from "@/lib/calendar-date";
import type { TrendLength } from "../types";

/** Transactions per "Load more" page. */
export const TRANSACTION_PAGE_LIMIT = 20;

/** Query-key factory for money. Every money query and cache update goes through here. */
export const moneyQueries = {
  /** Prefixes, for invalidation after a transaction or the currency changes. */
  allTransactions: () => ["get", "/v1/transactions"] as const,
  allSummaries: () => ["get", "/v1/money/summary"] as const,
  allSpendByCategory: () => ["get", "/v1/money/spend-by-category"] as const,
  allBudgets: () => ["get", "/v1/budgets"] as const,
  allTrends: () => ["get", "/v1/money/trend"] as const,
  /** The weekly chart is worked out from these; they hold every area's totals. */
  allInsights: () => ["get", "/v1/insights"] as const,
  allRecurring: () => ["get", "/v1/recurring-transactions"] as const,
  recurring: (api: ApiClient) =>
    queryOptions(api.queryHooks.queryOptions("get", "/v1/recurring-transactions")),
  summary: (api: ApiClient, month: CalendarMonth) =>
    queryOptions(
      api.queryHooks.queryOptions("get", "/v1/money/summary", { params: { query: { month } } }),
    ),
  spendByCategory: (api: ApiClient, month: CalendarMonth) =>
    queryOptions(
      api.queryHooks.queryOptions("get", "/v1/money/spend-by-category", {
        params: { query: { month } },
      }),
    ),
  trend: (api: ApiClient, month: CalendarMonth, months: TrendLength) =>
    queryOptions(
      api.queryHooks.queryOptions("get", "/v1/money/trend", {
        params: { query: { month, months } },
      }),
    ),
  budgets: (api: ApiClient, month: CalendarMonth) =>
    queryOptions(
      api.queryHooks.queryOptions("get", "/v1/budgets", { params: { query: { month } } }),
    ),
  /** The request for a month's transactions; pages are fetched with `cursor`. */
  monthTransactionsInit: (month: CalendarMonth) => {
    const { first, last } = monthRange(month);
    return { params: { query: { from: first, to: last, limit: TRANSACTION_PAGE_LIMIT } } };
  },
};
