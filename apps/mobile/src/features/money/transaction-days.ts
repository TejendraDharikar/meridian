import type { components } from "@meridian/contract";
import { addDays, formatShortDate, type CalendarDate } from "@/lib/dates";
import { formatMoney } from "@/lib/money";

// Copied from apps/web/src/features/money/transaction-days.ts, with its tests.

type Transaction = components["schemas"]["Transaction"];

export interface TransactionDay {
  date: CalendarDate;
  transactions: Transaction[];
}

/**
 * Groups transactions by date, keeping their order. The API returns them newest first, so the
 * days come out newest first too.
 */
export function groupByDay(transactions: readonly Transaction[]): TransactionDay[] {
  const days: TransactionDay[] = [];
  for (const transaction of transactions) {
    const current = days.at(-1);
    if (current?.date === transaction.date) current.transactions.push(transaction);
    else days.push({ date: transaction.date, transactions: [transaction] });
  }
  return days;
}

/** "Today", "Yesterday" or a short date such as "Fri 27 Nov". */
export function dayHeading(date: CalendarDate, today: CalendarDate): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  return formatShortDate(date);
}

/**
 * The day's net (income minus spending), one figure per currency: "−NPR 1,650.00", or
 * "−NPR 500.00 · +$20.00" on a day that mixes currencies. Minor units are integers, so the sums
 * are exact.
 */
export function formatDayNet(transactions: readonly Transaction[]): string {
  const netByCurrency = new Map<string, number>();
  for (const { currency, type, amountMinor } of transactions) {
    const signed = type === "EXPENSE" ? -amountMinor : amountMinor;
    netByCurrency.set(currency, (netByCurrency.get(currency) ?? 0) + signed);
  }
  return [...netByCurrency]
    .map(([currency, net]) => {
      const sign = net < 0 ? "−" : net > 0 ? "+" : "";
      return `${sign}${formatMoney(Math.abs(net), currency)}`;
    })
    .join(" · ");
}
