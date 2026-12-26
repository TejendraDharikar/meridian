// Copied from apps/web/src/features/money/trend-summary.ts. Keep the two the same; share them on a
// third copy.

import { formatMonth } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import type { MonthTotals } from "./types";

const PERCENT = 100;

/**
 * The share of income kept over the period, as a whole percent; negative when spending passed
 * income. Null without income, where a rate means nothing.
 */
export function savingsRatePercent(totals: {
  incomeMinor: number;
  netMinor: number;
}): number | null {
  if (totals.incomeMinor <= 0) return null;
  return Math.round((totals.netMinor / totals.incomeMinor) * PERCENT);
}

/** The month that kept the most (highest net), ignoring months with no money in or out. */
export function bestMonth(months: readonly MonthTotals[]): MonthTotals | null {
  const active = months.filter((month) => month.incomeMinor > 0 || month.expenseMinor > 0);
  return active.reduce<MonthTotals | null>(
    (best, month) => (best === null || month.netMinor > best.netMinor ? month : best),
    null,
  );
}

/** A category's share of the period's spending, as a whole percent. */
export function shareOfSpendingPercent(amountMinor: number, totalExpenseMinor: number): number {
  return totalExpenseMinor <= 0 ? 0 : Math.round((amountMinor / totalExpenseMinor) * PERCENT);
}

/**
 * How the last month's spending compares with the month before. A month still in progress is not
 * compared as "less", since part of a month always looks lower than a whole one.
 */
export function describeSpendingChange(
  months: readonly MonthTotals[],
  currency: string,
  isLastMonthInProgress: boolean,
): string | null {
  const last = months.at(-1);
  const previous = months.at(-2);
  if (!last || !previous) return null;
  const format = (amount: number) => formatMoney(amount, currency);
  const previousName = formatMonth(previous.month);
  if (isLastMonthInProgress) {
    return `So far this month you have spent ${format(last.expenseMinor)}. In ${previousName} you spent ${format(previous.expenseMinor)}.`;
  }
  const difference = last.expenseMinor - previous.expenseMinor;
  if (difference === 0) return `You spent the same as in ${previousName}.`;
  const direction = difference < 0 ? "less" : "more";
  return `You spent ${format(Math.abs(difference))} ${direction} than in ${previousName}.`;
}
