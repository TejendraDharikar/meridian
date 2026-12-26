import { http, HttpResponse } from "msw";
import type { Category } from "@/features/categories/types";
import type {
  Budget,
  BudgetStatus,
  CurrencyTotals,
  RecurringTransaction,
  Transaction,
} from "@/features/money/types";
import { addDays, addMonths, monthRange, todayInTimeZone } from "@/lib/calendar-date";
import { apiUrl } from "./api-url";
import { TEST_USER } from "./fixtures";
import { makeInsights, NOTHING } from "./insight-fixtures";
import { makeBudget, makeTransaction } from "./money-fixtures";
import { server } from "./msw-server";

interface FakeMoneyApiOptions {
  transactions?: Transaction[];
  categories?: Category[];
  budgets?: Budget[];
  rules?: RecurringTransaction[];
  currency?: string;
}

interface RecordedRequest {
  method: string;
  path: string;
  body: unknown;
}

const CURSOR_PATTERN = /^next-(\d+)$/;
const NEAR_LIMIT_SHARE = 0.8;

const DEFAULT_TREND_LENGTH = 6;
const DAYS_PER_WEEK = 7;
const MONTHS_PER_YEAR = 12;
const FAKE_TIME_ZONE = "Asia/Kathmandu";

/** The next repeat, without the API's short-month handling: tests use days every month has. */
function nextRepeat(rule: RecurringTransaction, date: string): string {
  if (rule.frequency === "WEEKLY") return addDays(date, DAYS_PER_WEEK);
  const months = rule.frequency === "MONTHLY" ? 1 : MONTHS_PER_YEAR;
  return `${addMonths(date.slice(0, 7), months)}${date.slice(7)}`;
}
const TOP_CATEGORY_COUNT = 5;

/** The `count` months ending with `month`, oldest first. */
function monthsEndingWith(month: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) => addMonths(month, index - count + 1));
}

/** The API's rule (budget-status.ts), in plain numbers for small test amounts. */
function budgetStatus(spentMinor: number, limitMinor: number): BudgetStatus {
  if (spentMinor > limitMinor) return "OVER";
  return spentMinor >= limitMinor * NEAR_LIMIT_SHARE ? "NEAR" : "ON_TRACK";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function newestFirst(a: Transaction, b: Transaction): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

function totalsFor(transactions: Transaction[]): CurrencyTotals[] {
  const currencies = [...new Set(transactions.map((transaction) => transaction.currency))].sort();
  return currencies.map((currency) => {
    const sum = (type: Transaction["type"]) =>
      transactions
        .filter((transaction) => transaction.currency === currency && transaction.type === type)
        .reduce((total, transaction) => total + transaction.amountMinor, 0);
    const incomeMinor = sum("INCOME");
    const expenseMinor = sum("EXPENSE");
    return { currency, incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
  });
}

/** A month of insights with only its money filled in, one bucket per day like the API's. */
function monthInsights(month: string, currency: string, transactions: Transaction[]) {
  const range = monthRange(month);
  const totalsOn = (matching: Transaction[]) => {
    const totals = totalsFor(matching).find((item) => item.currency === currency);
    return {
      ...NOTHING,
      incomeMinor: totals?.incomeMinor ?? 0,
      expenseMinor: totals?.expenseMinor ?? 0,
    };
  };
  const buckets = [];
  for (let start = range.first; start <= range.last; start = addDays(start, 1)) {
    buckets.push({ start, totals: totalsOn(transactions.filter((item) => item.date === start)) });
  }
  return makeInsights({
    period: "MONTH",
    range,
    currency,
    buckets,
    totals: totalsOn(transactions),
  });
}

/**
 * MSW handlers that behave like the money, category and /me endpoints over in-memory state, so
 * screen tests see refetched results. Cursors look like `next-20` (the index of the next item).
 */
export function useFakeMoneyApi({
  transactions = [],
  categories = [],
  budgets = [],
  rules = [],
  currency = "NPR",
}: FakeMoneyApiOptions) {
  const state = {
    transactions: [...transactions],
    categories: [...categories],
    budgets: [...budgets],
    rules: [...rules],
    currency,
  };
  const updateRule = (id: unknown, changes: Partial<RecurringTransaction>) => {
    const index = state.rules.findIndex((rule) => rule.id === id);
    const existing = state.rules[index];
    if (!existing) return null;
    const updated = { ...existing, ...changes };
    state.rules[index] = updated;
    return updated;
  };
  const requests: RecordedRequest[] = [];
  const record = async (request: Request): Promise<unknown> => {
    // Pause, resume and apply-due are POSTs without a body.
    const text = await request.text();
    const body: unknown = text ? JSON.parse(text) : undefined;
    requests.push({ method: request.method, path: new URL(request.url).pathname, body });
    return body;
  };
  const inMonth = (month: string) =>
    state.transactions.filter((transaction) => transaction.date.startsWith(month));
  const spentInMonth = (budget: Budget, month: string) =>
    inMonth(month)
      .filter(
        (transaction) =>
          transaction.type === "EXPENSE" &&
          transaction.categoryId === budget.categoryId &&
          transaction.currency === budget.currency,
      )
      .reduce((total, transaction) => total + transaction.amountMinor, 0);
  const categoryName = (categoryId: string | null) =>
    state.categories.find((item) => item.id === categoryId)?.name ?? null;

  server.use(
    http.get(apiUrl("/v1/me"), () => HttpResponse.json({ ...TEST_USER, currency: state.currency })),
    http.patch(apiUrl("/v1/me"), async ({ request }) => {
      const body = await record(request);
      if (isObject(body) && typeof body.currency === "string") state.currency = body.currency;
      return HttpResponse.json({ ...TEST_USER, currency: state.currency });
    }),
    http.get(apiUrl("/v1/categories"), ({ request }) => {
      const kind = new URL(request.url).searchParams.get("kind");
      const items = state.categories.filter((item) => !kind || item.kind === kind);
      return HttpResponse.json({ items, nextCursor: null });
    }),
    http.post(apiUrl("/v1/categories"), async ({ request }) => {
      const body = await record(request);
      const created: Category = {
        id: `0194f0c2-0000-7000-8000-${String(900 + state.categories.length).padStart(12, "0")}`,
        kind: isObject(body) && body.kind === "INCOME" ? "INCOME" : "EXPENSE",
        name: isObject(body) && typeof body.name === "string" ? body.name : "",
        color: "#8D99AE",
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
      };
      state.categories.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.get(apiUrl("/v1/transactions"), ({ request }) => {
      const params = new URL(request.url).searchParams;
      const from = params.get("from") ?? "0000-00-00";
      const to = params.get("to") ?? "9999-99-99";
      const limit = Number(params.get("limit") ?? "50");
      const cursor = params.get("cursor");
      // Like the real API, refuse cursors this fake never issued (such as "0").
      const cursorMatch = cursor === null ? null : CURSOR_PATTERN.exec(cursor);
      if (cursor !== null && !cursorMatch) {
        return HttpResponse.json(
          { type: "about:blank", title: "Bad Request", status: 400 },
          { status: 400, headers: { "Content-Type": "application/problem+json" } },
        );
      }
      const start = Number(cursorMatch?.[1] ?? "0");
      const matching = state.transactions
        .filter((transaction) => transaction.date >= from && transaction.date <= to)
        .sort(newestFirst);
      const end = start + limit;
      return HttpResponse.json({
        items: matching.slice(start, end),
        nextCursor: end < matching.length ? `next-${String(end)}` : null,
      });
    }),
    http.post(apiUrl("/v1/transactions"), async ({ request }) => {
      const body = await record(request);
      const created = makeTransaction({
        ...(isObject(body) ? body : {}),
        currency: state.currency,
      });
      state.transactions.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(apiUrl("/v1/transactions/:transactionId"), async ({ request, params }) => {
      const body = await record(request);
      const index = state.transactions.findIndex((item) => item.id === params.transactionId);
      const existing = state.transactions[index];
      if (!existing || !isObject(body)) return new HttpResponse(null, { status: 404 });
      const updated = { ...existing, ...body };
      state.transactions[index] = updated;
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl("/v1/transactions/:transactionId"), async ({ request, params }) => {
      await record(request);
      state.transactions = state.transactions.filter((item) => item.id !== params.transactionId);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl("/v1/money/summary"), ({ request }) => {
      const month = new URL(request.url).searchParams.get("month") ?? "";
      return HttpResponse.json({ month, totals: totalsFor(inMonth(month)) });
    }),
    http.get(apiUrl("/v1/money/spend-by-category"), ({ request }) => {
      const month = new URL(request.url).searchParams.get("month") ?? "";
      const sums = new Map<string | null, number>();
      for (const transaction of inMonth(month)) {
        if (transaction.type !== "EXPENSE" || transaction.currency !== state.currency) continue;
        sums.set(
          transaction.categoryId,
          (sums.get(transaction.categoryId) ?? 0) + transaction.amountMinor,
        );
      }
      const items = [...sums]
        .map(([categoryId, amountMinor]) => ({
          categoryId,
          categoryName: categoryName(categoryId),
          amountMinor,
        }))
        .sort((a, b) => b.amountMinor - a.amountMinor);
      return HttpResponse.json({ month, currency: state.currency, items });
    }),
    http.get(apiUrl("/v1/money/trend"), ({ request }) => {
      const params = new URL(request.url).searchParams;
      const month = params.get("month") ?? "";
      const length = Number(params.get("months") ?? DEFAULT_TREND_LENGTH);
      const months = monthsEndingWith(month, length).map((name) => {
        const totals = totalsFor(inMonth(name)).find((item) => item.currency === state.currency);
        return {
          month: name,
          incomeMinor: totals?.incomeMinor ?? 0,
          expenseMinor: totals?.expenseMinor ?? 0,
          netMinor: totals?.netMinor ?? 0,
        };
      });
      const sum = (key: "incomeMinor" | "expenseMinor") =>
        months.reduce((total, item) => total + item[key], 0);
      const incomeMinor = sum("incomeMinor");
      const expenseMinor = sum("expenseMinor");
      const categorySums = new Map<string | null, number>();
      for (const transaction of state.transactions) {
        const inPeriod = months.some((item) => transaction.date.startsWith(item.month));
        if (!inPeriod || transaction.type !== "EXPENSE") continue;
        if (transaction.currency !== state.currency) continue;
        categorySums.set(
          transaction.categoryId,
          (categorySums.get(transaction.categoryId) ?? 0) + transaction.amountMinor,
        );
      }
      return HttpResponse.json({
        currency: state.currency,
        months,
        totals: {
          currency: state.currency,
          incomeMinor,
          expenseMinor,
          netMinor: incomeMinor - expenseMinor,
        },
        averageIncomeMinor: Math.round(incomeMinor / length),
        averageExpenseMinor: Math.round(expenseMinor / length),
        topCategories: [...categorySums]
          .map(([categoryId, amountMinor]) => ({
            categoryId,
            categoryName: categoryName(categoryId),
            amountMinor,
          }))
          .sort((a, b) => b.amountMinor - a.amountMinor)
          .slice(0, TOP_CATEGORY_COUNT),
      });
    }),
    http.get(apiUrl("/v1/insights"), ({ request }) => {
      const month = (new URL(request.url).searchParams.get("date") ?? "").slice(0, 7);
      return HttpResponse.json(monthInsights(month, state.currency, inMonth(month)));
    }),
    http.get(apiUrl("/v1/recurring-transactions"), () => HttpResponse.json({ items: state.rules })),
    http.post(apiUrl("/v1/recurring-transactions"), async ({ request }) => {
      const body = await record(request);
      const fields = isObject(body) ? body : {};
      const startDate = typeof fields.startDate === "string" ? fields.startDate : "";
      const created: RecurringTransaction = {
        id: `0194f0c2-0000-7000-8000-0000000007${String(state.rules.length).padStart(2, "0")}`,
        type: fields.type === "INCOME" ? "INCOME" : "EXPENSE",
        amountMinor: typeof fields.amountMinor === "number" ? fields.amountMinor : 0,
        currency: state.currency,
        categoryId: typeof fields.categoryId === "string" ? fields.categoryId : null,
        note: typeof fields.note === "string" ? fields.note : null,
        frequency:
          fields.frequency === "WEEKLY" || fields.frequency === "YEARLY"
            ? fields.frequency
            : "MONTHLY",
        startDate,
        endDate: typeof fields.endDate === "string" ? fields.endDate : null,
        nextDate: startDate,
        status: "ACTIVE",
        createdAt: "2026-11-01T00:00:00.000Z",
        updatedAt: "2026-11-01T00:00:00.000Z",
      };
      state.rules.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    // Not recorded: the screen calls it on every open, which would crowd the recorded requests.
    http.post(apiUrl("/v1/recurring-transactions/apply-due"), () => {
      const today = todayInTimeZone(FAKE_TIME_ZONE);
      let recorded = 0;
      for (const rule of state.rules) {
        let next = rule.nextDate;
        while (rule.status === "ACTIVE" && next !== null && next <= today) {
          state.transactions.push(
            makeTransaction({
              type: rule.type,
              amountMinor: rule.amountMinor,
              currency: rule.currency,
              categoryId: rule.categoryId,
              note: rule.note,
              date: next,
              recurringTransactionId: rule.id,
            }),
          );
          recorded++;
          next = nextRepeat(rule, next);
        }
        updateRule(rule.id, { nextDate: next });
      }
      return HttpResponse.json({ recorded });
    }),
    http.patch(apiUrl("/v1/recurring-transactions/:id"), async ({ request, params }) => {
      const body = await record(request);
      const updated = updateRule(params.id, isObject(body) ? body : {});
      return updated ? HttpResponse.json(updated) : new HttpResponse(null, { status: 404 });
    }),
    http.delete(apiUrl("/v1/recurring-transactions/:id"), async ({ request, params }) => {
      await record(request);
      state.rules = state.rules.filter((rule) => rule.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.post(apiUrl("/v1/recurring-transactions/:id/pause"), async ({ request, params }) => {
      await record(request);
      const updated = updateRule(params.id, { status: "PAUSED" });
      return updated ? HttpResponse.json(updated) : new HttpResponse(null, { status: 404 });
    }),
    http.post(apiUrl("/v1/recurring-transactions/:id/resume"), async ({ request, params }) => {
      await record(request);
      const updated = updateRule(params.id, { status: "ACTIVE" });
      return updated ? HttpResponse.json(updated) : new HttpResponse(null, { status: 404 });
    }),
    http.get(apiUrl("/v1/budgets"), ({ request }) => {
      const month = new URL(request.url).searchParams.get("month") ?? "";
      const items = state.budgets
        .map((budget) => {
          const spentMinor = spentInMonth(budget, month);
          return {
            id: budget.id,
            categoryId: budget.categoryId,
            categoryName: categoryName(budget.categoryId) ?? "",
            amountMinor: budget.amountMinor,
            currency: budget.currency,
            spentMinor,
            remainingMinor: budget.amountMinor - spentMinor,
            status: budgetStatus(spentMinor, budget.amountMinor),
          };
        })
        .sort((a, b) => a.categoryName.localeCompare(b.categoryName));
      return HttpResponse.json({ month, items });
    }),
    http.post(apiUrl("/v1/budgets"), async ({ request }) => {
      const body = await record(request);
      const categoryId =
        isObject(body) && typeof body.categoryId === "string" ? body.categoryId : "";
      if (state.budgets.some((budget) => budget.categoryId === categoryId)) {
        return HttpResponse.json(
          { type: "about:blank", title: "Conflict", status: 409 },
          { status: 409, headers: { "Content-Type": "application/problem+json" } },
        );
      }
      const created = makeBudget({
        categoryId,
        amountMinor: isObject(body) && typeof body.amountMinor === "number" ? body.amountMinor : 0,
        currency: state.currency,
      });
      state.budgets.push(created);
      return HttpResponse.json(created, { status: 201 });
    }),
    http.patch(apiUrl("/v1/budgets/:budgetId"), async ({ request, params }) => {
      const body = await record(request);
      const index = state.budgets.findIndex((item) => item.id === params.budgetId);
      const existing = state.budgets[index];
      if (!existing || !isObject(body)) return new HttpResponse(null, { status: 404 });
      const updated = { ...existing, ...body };
      state.budgets[index] = updated;
      return HttpResponse.json(updated);
    }),
    http.delete(apiUrl("/v1/budgets/:budgetId"), async ({ request, params }) => {
      await record(request);
      state.budgets = state.budgets.filter((item) => item.id !== params.budgetId);
      return new HttpResponse(null, { status: 204 });
    }),
  );

  return { state, requests };
}
