"use client";

import { useMemo } from "react";
import { ListSkeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { LoadError } from "@/components/ui/load-error";
import { useCategories } from "@/features/categories/api/use-categories";
import type { Category } from "@/features/categories/types";
import type { CalendarDate, CalendarMonth } from "@/lib/calendar-date";
import { useMonthTransactions } from "../api/use-money";
import { useTransactionsWithWaitingSaves } from "../api/use-pending-transaction-writes";
import { useRecurringTransactions } from "../api/use-recurring";
import { dayHeading, formatDayNet, groupByDay } from "../transaction-days";
import { TransactionItem } from "./transaction-item";

/** Expense and income categories together, so every row can find its own. */
function useMoneyCategoriesById(): Map<string, Category> {
  const expense = useCategories("EXPENSE");
  const income = useCategories("INCOME");
  const all = [...(expense.data?.items ?? []), ...(income.data?.items ?? [])];
  return new Map(all.map((category) => [category.id, category]));
}

interface TransactionListProps {
  month: CalendarMonth;
  today: CalendarDate;
}

/**
 * The month's transactions, newest first and grouped under day headings with each day's net,
 * like a bank statement. Handles loading, empty, error and "load more".
 */
export function TransactionList({ month, today }: TransactionListProps) {
  const transactions = useMonthTransactions(month);
  const loaded = useMemo(
    () => transactions.data?.pages.flatMap((page) => page.items),
    [transactions.data],
  );
  const withWaiting = useTransactionsWithWaitingSaves(month, loaded);
  const categoriesById = useMoneyCategoriesById();
  const rules = useRecurringTransactions();
  const frequencyByRuleId = new Map(
    (rules.data?.items ?? []).map((rule) => [rule.id, rule.frequency]),
  );

  if (transactions.isPending) {
    return <ListSkeleton label="Loading transactions…" rows={4} />;
  }
  // A failed "Load more" also sets isError, but keeps the pages already loaded.
  if (!withWaiting) {
    return (
      <LoadError onRetry={() => void transactions.refetch()}>
        We could not load your transactions.
      </LoadError>
    );
  }

  const { items, waitingIds } = withWaiting;
  if (items.length === 0) {
    return (
      <p className="rounded-2xl bg-surface p-6 text-center shadow-sm">
        No transactions this month. Press New transaction to add one.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* One card for the month; days are subheadings inside it, not cards of their own. */}
      <div className="divide-y divide-ink/10 overflow-hidden rounded-2xl bg-surface shadow-sm">
        {groupByDay(items).map((day) => {
          const headingId = `transactions-${day.date}`;
          return (
            <section key={day.date} aria-labelledby={headingId}>
              <div className="flex items-baseline justify-between gap-3 bg-ink/4 px-4 py-2">
                <h3 id={headingId} className="text-sm font-bold">
                  {dayHeading(day.date, today)}
                </h3>
                {/* A day with one transaction would only repeat its amount. */}
                {day.transactions.length > 1 ? (
                  <p className="text-sm font-semibold text-ink/75 tabular-nums">
                    <span className="sr-only">Net </span>
                    {formatDayNet(day.transactions)}
                  </p>
                ) : null}
              </div>
              <ul className="divide-y divide-ink/10">
                {day.transactions.map((transaction) => (
                  <TransactionItem
                    key={transaction.id}
                    transaction={transaction}
                    category={
                      transaction.categoryId
                        ? categoriesById.get(transaction.categoryId)
                        : undefined
                    }
                    repeatFrequency={frequencyByRuleId.get(
                      transaction.recurringTransactionId ?? "",
                    )}
                    isWaiting={waitingIds.has(transaction.id)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>
      {transactions.isError ? (
        <FormAlert>We could not load more transactions. Please try again.</FormAlert>
      ) : null}
      {transactions.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          isPending={transactions.isFetchingNextPage}
          pendingLabel="Loading…"
          onClick={() => void transactions.fetchNextPage()}
        >
          Load more
        </Button>
      ) : null}
    </div>
  );
}
