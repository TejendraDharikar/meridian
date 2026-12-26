"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { NewEntryCard } from "@/components/ui/new-entry-card";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import {
  type CalendarDate,
  type CalendarMonth,
  isCalendarMonth,
  monthOf,
  monthRange,
  todayInTimeZone,
} from "@/lib/calendar-date";
import { useApplyDueOnOpen } from "../api/use-recurring";
import { type MoneyView, moneyPath, parseMoneyView } from "../routes";
import { CategorySpending } from "./category-spending";
import { MonthCharts } from "./month-charts";
import { MonthHero } from "./month-hero";
import { MoneyViewTabs } from "./money-view-tabs";
import { RecurringTransactions } from "./recurring-transactions";
import { SectionHeader } from "./section-header";
import { TransactionForm } from "./transaction-form";
import { TransactionList } from "./transaction-list";
import { Trends } from "./trends";

interface MoneyScreenProps {
  /** The `?month=` query value; missing or invalid means this month. */
  requestedMonth: string | undefined;
  /** The `?view=` query value; missing or invalid means the month view. */
  requestedView: string | undefined;
}

/** New transactions default to today in this month, or the month's first day otherwise. */
function defaultDateFor(month: CalendarMonth, today: CalendarDate): CalendarDate {
  return monthOf(today) === month ? today : monthRange(month).first;
}

interface MonthViewProps {
  month: CalendarMonth;
  today: CalendarDate;
  currency: string;
  /** Whether the New transaction form is open; the toolbar button opens it. */
  isAdding: boolean;
  onCloseAdding: () => void;
}

/**
 * One month: its charts, spending by category against any budgets, repeating items (folded away), then its
 * transactions. Each section carries its own add action in its header.
 */
function MonthView({ month, today, currency, isAdding, onCloseAdding }: MonthViewProps) {
  return (
    <>
      {isAdding ? (
        <NewEntryCard title="Add a transaction">
          {/* key resets the form when the month or currency changes. */}
          <TransactionForm
            key={`${month}-${currency}`}
            currency={currency}
            defaultDate={defaultDateFor(month, today)}
            quickAddToday={today}
            onClose={onCloseAdding}
          />
        </NewEntryCard>
      ) : null}
      <MonthCharts month={month} today={today} />
      <CategorySpending month={month} currency={currency} />
      <RecurringTransactions currency={currency} today={today} />
      <section aria-labelledby="transactions-heading" className="flex flex-col gap-4">
        <SectionHeader id="transactions-heading" title="Transactions" />
        <TransactionList month={month} today={today} />
      </section>
    </>
  );
}

/**
 * Money, in two views: one month (totals, spending against budgets, repeating items,
 * transactions) and the trend over several months ending at that month. Both share the month
 * arrows; the toolbar holds the view tabs and, in the month view, New transaction.
 */
export function MoneyScreen({ requestedMonth, requestedView }: MoneyScreenProps) {
  const router = useRouter();
  const currentUser = useCurrentUser();
  const [isAdding, setIsAdding] = useState(false);
  useApplyDueOnOpen();
  // ProtectedShell renders this only after the user has loaded.
  if (!currentUser.data) return null;

  const { currency, timeZone } = currentUser.data;
  const today = todayInTimeZone(timeZone);
  const currentMonth = monthOf(today);
  const month = requestedMonth && isCalendarMonth(requestedMonth) ? requestedMonth : currentMonth;
  const view = parseMoneyView(requestedView);
  const navigateTo = (next: CalendarMonth, nextView: MoneyView = view) => {
    router.push(moneyPath(next, currentMonth, nextView));
  };

  return (
    <div data-area="money" className="flex flex-col gap-6">
      <MonthHero
        month={month}
        currentMonth={currentMonth}
        currency={currency}
        onNavigate={navigateTo}
        showTotals={view === "month"}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MoneyViewTabs view={view} month={month} currentMonth={currentMonth} />
        {view === "month" && !isAdding ? (
          <Button
            className="w-full sm:w-auto"
            onClick={() => {
              setIsAdding(true);
            }}
          >
            New transaction
          </Button>
        ) : null}
      </div>
      {view === "month" ? (
        <MonthView
          month={month}
          today={today}
          currency={currency}
          isAdding={isAdding}
          onCloseAdding={() => {
            setIsAdding(false);
          }}
        />
      ) : (
        <section aria-labelledby="trends-heading" className="flex flex-col gap-4">
          {/* The tab already says Trends; the heading names the region for screen readers. */}
          <h2 id="trends-heading" className="sr-only">
            Trends
          </h2>
          <Trends
            month={month}
            currentMonth={currentMonth}
            onSelectMonth={(next) => {
              navigateTo(next, "month");
            }}
          />
        </section>
      )}
    </div>
  );
}
