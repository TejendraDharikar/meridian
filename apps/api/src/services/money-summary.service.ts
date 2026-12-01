import { ValidationError } from "../errors/app-errors.js";
import { type CalendarMonth, monthOf, monthRange, monthsEndingWith } from "../lib/calendar-date.js";
import { isValidCurrency } from "../lib/locale-validation.js";
import { toSafeAmount } from "../lib/money-amount.js";
import type {
  CategorySpendRow,
  DailyTotal,
  TransactionRepository,
  TransactionTotal,
} from "../repositories/transaction.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { requireSessionUser } from "./session-user.js";

export interface CurrencyTotals {
  currency: string;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface MonthlyMoneySummary {
  month: CalendarMonth;
  /** One entry per currency used that month, sorted by currency code. */
  totals: CurrencyTotals[];
}

export interface CategorySpend {
  categoryId: string | null;
  categoryName: string | null;
  amountMinor: number;
}

export interface SpendByCategory {
  month: CalendarMonth;
  currency: string;
  /** Largest first; uncategorised spending has a null category. */
  items: CategorySpend[];
}

export const TREND_LENGTHS = [3, 6, 12] as const;
export type TrendLength = (typeof TREND_LENGTHS)[number];
/** Matches the `months` default in the contract. */
export const DEFAULT_TREND_LENGTH: TrendLength = 6;
/** How many of the period's largest spending categories the trend lists. */
export const TOP_CATEGORY_COUNT = 5;

export interface MonthTotals {
  month: CalendarMonth;
  incomeMinor: number;
  expenseMinor: number;
  netMinor: number;
}

export interface MoneyTrend {
  currency: string;
  /** Every month of the period, oldest first, zeros included. */
  months: MonthTotals[];
  totals: CurrencyTotals;
  averageIncomeMinor: number;
  averageExpenseMinor: number;
  /** Largest first, at most TOP_CATEGORY_COUNT. */
  topCategories: CategorySpend[];
}

interface MonthSums {
  income: bigint;
  expense: bigint;
}

/** Adds each day's totals into its month. Days outside the listed months are ignored. */
function sumByMonth(months: readonly CalendarMonth[], days: readonly DailyTotal[]) {
  const sums = new Map<CalendarMonth, MonthSums>(
    months.map((month) => [month, { income: 0n, expense: 0n }]),
  );
  for (const day of days) {
    const sum = sums.get(monthOf(day.date));
    if (!sum) continue;
    if (day.type === "INCOME") sum.income += day.amountMinor;
    else sum.expense += day.amountMinor;
  }
  return sums;
}

/** Rounds half up, in bigint, so an average of exact amounts is never a float. */
function averageOf(total: bigint, count: number): number {
  const divisor = BigInt(count);
  return toSafeAmount((total * 2n + divisor) / (2n * divisor));
}

function toCategorySpend(row: CategorySpendRow): CategorySpend {
  return {
    categoryId: row.categoryId,
    categoryName: row.categoryName,
    amountMinor: toSafeAmount(row.amountMinor),
  };
}

function sumOf(totals: TransactionTotal[], currency: string, type: TransactionTotal["type"]) {
  return totals
    .filter((total) => total.currency === currency && total.type === type)
    .reduce((sum, total) => sum + total.amountMinor, 0n);
}

/** Bigint arithmetic first, so the net is exact before it becomes a JSON number. */
function totalsForCurrency(totals: TransactionTotal[], currency: string): CurrencyTotals {
  const income = sumOf(totals, currency, "INCOME");
  const expense = sumOf(totals, currency, "EXPENSE");
  return {
    currency,
    incomeMinor: toSafeAmount(income),
    expenseMinor: toSafeAmount(expense),
    netMinor: toSafeAmount(income - expense),
  };
}

function largestFirst(a: CategorySpendRow, b: CategorySpendRow): number {
  if (a.amountMinor !== b.amountMinor) return a.amountMinor > b.amountMinor ? -1 : 1;
  return (a.categoryName ?? "").localeCompare(b.categoryName ?? "");
}

export class MoneySummaryService {
  constructor(
    private readonly transactions: TransactionRepository,
    private readonly users: UserRepository,
  ) {}

  /** Income, expense and net for a month, per currency. */
  async getMonthlySummary(userId: string, month: CalendarMonth): Promise<MonthlyMoneySummary> {
    const totals = await this.transactions.totalsByCurrencyAndType(userId, monthRange(month));
    const currencies = [...new Set(totals.map((total) => total.currency))].sort();
    return { month, totals: currencies.map((currency) => totalsForCurrency(totals, currency)) };
  }

  /** A month's expenses in one currency (the user's by default), grouped by category. */
  async getSpendByCategory(
    userId: string,
    month: CalendarMonth,
    requestedCurrency: string | undefined,
  ): Promise<SpendByCategory> {
    const currency = await this.resolveCurrency(userId, requestedCurrency);
    const rows = await this.transactions.expensesByCategory(userId, monthRange(month), currency);
    return {
      month,
      currency,
      items: [...rows].sort(largestFirst).map(toCategorySpend),
    };
  }

  /**
   * Income and spending for each month of a period ending at `endMonth`, in one currency (the
   * user's by default), with totals, monthly averages and the largest spending categories.
   */
  async getTrend(
    userId: string,
    endMonth: CalendarMonth,
    length: TrendLength,
    requestedCurrency: string | undefined,
  ): Promise<MoneyTrend> {
    const currency = await this.resolveCurrency(userId, requestedCurrency);
    const months = monthsEndingWith(endMonth, length);
    const range = {
      first: monthRange(months[0] ?? endMonth).first,
      last: monthRange(endMonth).last,
    };
    const days = await this.transactions.dailyTotals(userId, range, currency);
    const categoryRows = await this.transactions.expensesByCategory(userId, range, currency);
    const sums = sumByMonth(months, days);
    const income = [...sums.values()].reduce((total, sum) => total + sum.income, 0n);
    const expense = [...sums.values()].reduce((total, sum) => total + sum.expense, 0n);
    return {
      currency,
      months: [...sums].map(([month, sum]) => ({
        month,
        incomeMinor: toSafeAmount(sum.income),
        expenseMinor: toSafeAmount(sum.expense),
        netMinor: toSafeAmount(sum.income - sum.expense),
      })),
      totals: {
        currency,
        incomeMinor: toSafeAmount(income),
        expenseMinor: toSafeAmount(expense),
        netMinor: toSafeAmount(income - expense),
      },
      averageIncomeMinor: averageOf(income, length),
      averageExpenseMinor: averageOf(expense, length),
      topCategories: [...categoryRows]
        .sort(largestFirst)
        .slice(0, TOP_CATEGORY_COUNT)
        .map(toCategorySpend),
    };
  }

  /** The requested currency, or the user's own, checked against ISO 4217. */
  private async resolveCurrency(userId: string, requested: string | undefined): Promise<string> {
    const currency = requested ?? (await requireSessionUser(this.users, userId)).currency;
    if (!isValidCurrency(currency)) {
      throw new ValidationError("Unknown currency", [
        { path: "/query/currency", message: "must be an ISO 4217 currency code" },
      ]);
    }
    return currency;
  }
}
