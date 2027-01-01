import type { components } from "@meridian/contract";
import type { RecurringTransaction } from "@/features/money/types";
import { addDays, addMonths, monthOf, monthRange } from "@/lib/dates";
import { problem, USER } from "./api-data";
import { createFakeBudgets } from "./fake-budgets";
import { createFakeRecurring } from "./fake-recurring";
import { json, readFields, type SentRequest } from "./fake-fetch";
import { makeInsights, NOTHING } from "./insights-data";

type Budget = components["schemas"]["Budget"];
type Transaction = components["schemas"]["Transaction"];
type Category = components["schemas"]["Category"];
type MoneyTrend = components["schemas"]["MoneyTrend"];
type CurrencyTotals = components["schemas"]["CurrencyTotals"];

const DEFAULT_PAGE_SIZE = 50;
const TRANSACTION_PATH = /^\/v1\/transactions\/([^/]+)$/;

/** The month's totals per currency, worked out the way the API does. */
function summarise(transactions: readonly Transaction[]): CurrencyTotals[] {
  const byCurrency = new Map<string, CurrencyTotals>();
  for (const { currency, type, amountMinor } of transactions) {
    const totals = byCurrency.get(currency) ?? {
      currency,
      incomeMinor: 0,
      expenseMinor: 0,
      netMinor: 0,
    };
    if (type === "INCOME") totals.incomeMinor += amountMinor;
    else totals.expenseMinor += amountMinor;
    totals.netMinor = totals.incomeMinor - totals.expenseMinor;
    byCurrency.set(currency, totals);
  }
  return [...byCurrency.values()];
}

/** The month's spending per category, in the user's currency. */
function spendByCategory(transactions: readonly Transaction[], categories: readonly Category[]) {
  const sums = new Map<string | null, number>();
  for (const { type, currency, categoryId, amountMinor } of transactions) {
    if (type !== "EXPENSE" || currency !== USER.currency) continue;
    sums.set(categoryId, (sums.get(categoryId) ?? 0) + amountMinor);
  }
  return [...sums].map(([categoryId, amountMinor]) => ({
    categoryId,
    categoryName: categories.find(({ id }) => id === categoryId)?.name ?? null,
    amountMinor,
  }));
}

/** The months ending with `lastMonth`, each with its own totals, as the API's trend answers. */
function trendOf(
  lastMonth: string,
  length: number,
  transactionsOf: (month: string) => readonly Transaction[],
  categories: readonly Category[],
): MoneyTrend {
  const months = Array.from({ length }, (_, index) => addMonths(lastMonth, index - length + 1));
  const all = months.flatMap(transactionsOf);
  const totalsOf = (transactions: readonly Transaction[]) =>
    summarise(transactions).find(({ currency }) => currency === USER.currency) ?? {
      currency: USER.currency,
      incomeMinor: 0,
      expenseMinor: 0,
      netMinor: 0,
    };
  const totals = totalsOf(all);
  return {
    currency: USER.currency,
    months: months.map((month) => {
      const { incomeMinor, expenseMinor, netMinor } = totalsOf(transactionsOf(month));
      return { month, incomeMinor, expenseMinor, netMinor };
    }),
    totals,
    averageIncomeMinor: Math.round(totals.incomeMinor / length),
    averageExpenseMinor: Math.round(totals.expenseMinor / length),
    topCategories: spendByCategory(all, categories),
  };
}

/** A month of insights with only its money filled in, one bucket per day like the API's. */
function monthInsights(month: string, transactions: readonly Transaction[]) {
  const range = monthRange(month);
  const totalsOf = (matching: readonly Transaction[]) => {
    const own = summarise(matching).find(({ currency }) => currency === USER.currency);
    return {
      ...NOTHING,
      incomeMinor: own?.incomeMinor ?? 0,
      expenseMinor: own?.expenseMinor ?? 0,
    };
  };
  const buckets = [];
  for (let start = range.first; start <= range.last; start = addDays(start, 1)) {
    buckets.push({ start, totals: totalsOf(transactions.filter(({ date }) => date === start)) });
  }
  return makeInsights({ period: "MONTH", range, buckets, totals: totalsOf(transactions) });
}

const text = (value: unknown): string | null => (typeof value === "string" ? value : null);

let nextTimestamp = 0;

/** A transaction made from a create's body, as the server would save it. */
function readCreate(body: string): Transaction {
  const fields = readFields(body);
  const createdAt = new Date(Date.UTC(2026, 11, 12, 3, 0, nextTimestamp++)).toISOString();
  return {
    id: text(fields.id) ?? "",
    type: fields.type === "INCOME" ? "INCOME" : "EXPENSE",
    amountMinor: typeof fields.amountMinor === "number" ? fields.amountMinor : 0,
    currency: text(fields.currency) ?? USER.currency,
    date: text(fields.date) ?? "",
    categoryId: text(fields.categoryId),
    note: text(fields.note),
    recurringTransactionId: null,
    createdAt,
    updatedAt: createdAt,
  };
}

/** A PATCH's changes applied as the server does: null removes a category or note. */
function withChanges(transaction: Transaction, fields: Record<string, unknown>): Transaction {
  const nullable = (name: string, current: string | null) =>
    name in fields ? text(fields[name]) : current;
  return {
    ...transaction,
    type: fields.type === "INCOME" || fields.type === "EXPENSE" ? fields.type : transaction.type,
    amountMinor:
      typeof fields.amountMinor === "number" ? fields.amountMinor : transaction.amountMinor,
    date: text(fields.date) ?? transaction.date,
    categoryId: nullable("categoryId", transaction.categoryId),
    note: nullable("note", transaction.note),
  };
}

/** Newest date first, as the API lists them. */
function newestFirst(a: Transaction, b: Transaction): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

interface FakeMoneyOptions {
  transactions?: Transaction[];
  categories?: Category[];
  budgets?: Budget[];
  rules?: RecurringTransaction[];
  /** What the server records for the rules the next time it is asked. */
  dueRepeats?: Transaction[];
}

/**
 * A server holding money data that remembers changes. `override` answers a request first;
 * return undefined to let the server answer.
 */
export function createFakeMoney(
  {
    transactions = [],
    categories = [],
    budgets: initialBudgets = [],
    rules = [],
    dueRepeats = [],
  }: FakeMoneyOptions,
  override: (request: SentRequest) => Response | Promise<Response> | undefined = () => undefined,
) {
  const saved = new Map(transactions.map((transaction) => [transaction.id, transaction]));

  const inRange = (from: string, to: string) =>
    [...saved.values()]
      .filter((transaction) => transaction.date >= from && transaction.date <= to)
      .sort(newestFirst);

  const inMonth = (month: string) => inRange(`${month}-01`, `${month}-31`);
  const budgets = createFakeBudgets(initialBudgets, categories, inMonth);
  const due = [...dueRepeats];
  const recurring = createFakeRecurring(rules, () => {
    const recorded = due.splice(0);
    for (const transaction of recorded) saved.set(transaction.id, transaction);
    return recorded.length;
  });

  const answer = (request: SentRequest): Response | Promise<Response> => {
    const answered = override(request) ?? budgets.answer(request) ?? recurring.answer(request);
    if (answered) return answered;
    if (request.path === "/v1/me") return json(USER);
    if (request.path === "/v1/categories") return json({ items: categories, nextCursor: null });
    if (request.path === "/v1/money/summary") {
      const month = request.query.get("month") ?? "";
      return json({ month, totals: summarise(inMonth(month)) });
    }
    if (request.path === "/v1/money/spend-by-category") {
      const month = request.query.get("month") ?? "";
      const items = spendByCategory(inMonth(month), categories);
      return json({ month, currency: USER.currency, items });
    }
    if (request.path === "/v1/money/trend") {
      const month = request.query.get("month") ?? "";
      const length = Number(request.query.get("months"));
      return json(trendOf(month, length, inMonth, categories));
    }
    if (request.path === "/v1/insights") {
      const month = monthOf(request.query.get("date") ?? "");
      return json(monthInsights(month, inMonth(month)));
    }
    if (request.path === "/v1/transactions" && request.method === "GET") {
      const all = inRange(request.query.get("from") ?? "", request.query.get("to") ?? "");
      const start = Number(request.query.get("cursor") ?? "0");
      const limit = Number(request.query.get("limit") ?? DEFAULT_PAGE_SIZE);
      const end = start + limit;
      return json({
        items: all.slice(start, end),
        nextCursor: end < all.length ? String(end) : null,
      });
    }
    if (request.path === "/v1/transactions" && request.method === "POST") {
      const created = readCreate(request.body);
      // A repeated ID gets the first save back, as the API does for retries.
      const earlier = saved.get(created.id);
      if (earlier) return json(earlier, 200);
      saved.set(created.id, created);
      return json(created, 201);
    }
    const id = TRANSACTION_PATH.exec(request.path)?.[1];
    if (id !== undefined && request.method === "DELETE") {
      if (!saved.delete(id)) return problem(404, "Not Found", "No such transaction.");
      return new Response(null, { status: 204 });
    }
    const existing = id === undefined ? undefined : saved.get(id);
    if (existing && request.method === "PATCH") {
      const updated = withChanges(existing, readFields(request.body));
      saved.set(existing.id, updated);
      return json(updated);
    }
    throw new Error(`Unexpected ${request.method} ${request.path}`);
  };

  return { answer, saved, budgets: budgets.saved, rules: recurring.saved };
}
