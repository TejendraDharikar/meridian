import {
  type InfiniteData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";
import { dataOrThrow } from "@/lib/api-result";
import { monthRange, type CalendarMonth } from "@/lib/dates";
import { useServices } from "@/lib/services";
import type { Category, Transaction, TrendLength } from "./types";

/** Transactions per page; more load as the list nears its end. */
const TRANSACTION_PAGE_SIZE = 50;
/** One page covers every category a person keeps. */
const CATEGORY_PAGE_SIZE = 100;

/** The first page has no cursor. */
const FIRST_PAGE: string | undefined = undefined;

/** Cache keys for money, shared by the screens and the writes that change them. */
export const moneyKeys = {
  all: ["money"] as const,
  summary: (month: CalendarMonth | undefined) => ["money", "summary", month] as const,
  /** First part of every month's transactions key. */
  allTransactions: ["money", "transactions"] as const,
  transactions: (month: CalendarMonth | undefined) => ["money", "transactions", month] as const,
  spending: (month: CalendarMonth | undefined) => ["money", "spending", month] as const,
  /** Kept with money, so that a new transaction refreshes them too. */
  days: (month: CalendarMonth | undefined) => ["money", "days", month] as const,
  budgets: (month: CalendarMonth | undefined) => ["money", "budgets", month] as const,
  trend: (month: CalendarMonth, months: TrendLength) => ["money", "trend", month, months] as const,
  categories: ["categories"] as const,
};

/** Income, spending and net for the month, one entry per currency. */
export function useMonthSummary(month: CalendarMonth | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: moneyKeys.summary(month),
    enabled: month !== undefined,
    queryFn: async () => {
      const answer = await api.GET("/v1/money/summary", {
        params: { query: { month: month ?? "" } },
      });
      return dataOrThrow(answer).totals;
    },
  });
}

/** The month's spending by category, in the user's currency. */
export function useSpendByCategory(month: CalendarMonth | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: moneyKeys.spending(month),
    enabled: month !== undefined,
    queryFn: async () =>
      dataOrThrow(
        await api.GET("/v1/money/spend-by-category", {
          params: { query: { month: month ?? "" } },
        }),
      ),
  });
}

/** Income and spending on each day of the month, in the user's currency. */
export function useMoneyDays(month: CalendarMonth | undefined) {
  const { api } = useServices();
  return useQuery({
    queryKey: moneyKeys.days(month),
    enabled: month !== undefined,
    queryFn: async () => {
      const { first } = monthRange(month ?? "");
      const answer = await api.GET("/v1/insights", {
        params: { query: { period: "MONTH", date: first } },
      });
      return dataOrThrow(answer);
    },
  });
}

/** Income and spending month by month, over the months ending with this one. */
export function useMoneyTrend(month: CalendarMonth, months: TrendLength) {
  const { api } = useServices();
  return useQuery({
    queryKey: moneyKeys.trend(month, months),
    queryFn: async () =>
      dataOrThrow(await api.GET("/v1/money/trend", { params: { query: { month, months } } })),
  });
}

/** The month's transactions, newest first, a page at a time. */
export function useMonthTransactions(month: CalendarMonth | undefined) {
  const { api } = useServices();
  return useInfiniteQuery({
    queryKey: moneyKeys.transactions(month),
    enabled: month !== undefined,
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor ?? undefined,
    queryFn: async ({ pageParam }) => {
      const { first, last } = monthRange(month ?? "");
      const answer = await api.GET("/v1/transactions", {
        params: {
          query: { from: first, to: last, limit: TRANSACTION_PAGE_SIZE, cursor: pageParam },
        },
      });
      return dataOrThrow(answer);
    },
  });
}

/** Reads the transactions of every month opened lately from the phone, without a request. */
export function useLoadedTransactions(): () => Transaction[] {
  const queryClient = useQueryClient();
  return useCallback(
    () =>
      queryClient
        .getQueriesData<InfiniteData<{ items: Transaction[] }>>({
          queryKey: moneyKeys.allTransactions,
        })
        .flatMap(([, data]) => data?.pages.flatMap((page) => page.items) ?? []),
    [queryClient],
  );
}

function categoriesById(categories: readonly Category[]): ReadonlyMap<string, Category> {
  return new Map(categories.map((category) => [category.id, category]));
}

/**
 * Every category, by ID, to name each transaction's. The cache holds the plain list and the map
 * is built on read: the cache is saved on the phone as JSON, which cannot hold a Map.
 */
export function useCategoriesById() {
  const { api } = useServices();
  return useQuery({
    queryKey: moneyKeys.categories,
    queryFn: async () => {
      const answer = await api.GET("/v1/categories", {
        params: { query: { limit: CATEGORY_PAGE_SIZE } },
      });
      return dataOrThrow(answer).items;
    },
    select: categoriesById,
  });
}
