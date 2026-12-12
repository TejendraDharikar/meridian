import type { components } from "@meridian/contract";
import { USER } from "./api-data";
import { json, type SentRequest } from "./fake-fetch";

type Transaction = components["schemas"]["Transaction"];
type Category = components["schemas"]["Category"];
type CurrencyTotals = components["schemas"]["CurrencyTotals"];

const DEFAULT_PAGE_SIZE = 50;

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

/** Newest date first, as the API lists them. */
function newestFirst(a: Transaction, b: Transaction): number {
  return b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt);
}

/**
 * A server holding money data that remembers changes. `override` answers a request first;
 * return undefined to let the server answer.
 */
export function createFakeMoney(
  { transactions = [], categories = [] }: { transactions?: Transaction[]; categories?: Category[] },
  override: (request: SentRequest) => Response | Promise<Response> | undefined = () => undefined,
) {
  const saved = new Map(transactions.map((transaction) => [transaction.id, transaction]));

  const inRange = (from: string, to: string) =>
    [...saved.values()]
      .filter((transaction) => transaction.date >= from && transaction.date <= to)
      .sort(newestFirst);

  const answer = (request: SentRequest): Response | Promise<Response> => {
    const overridden = override(request);
    if (overridden) return overridden;
    if (request.path === "/v1/me") return json(USER);
    if (request.path === "/v1/categories") return json({ items: categories, nextCursor: null });
    if (request.path === "/v1/money/summary") {
      const month = request.query.get("month") ?? "";
      return json({ month, totals: summarise(inRange(`${month}-01`, `${month}-31`)) });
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
    throw new Error(`Unexpected ${request.method} ${request.path}`);
  };

  return { answer, saved };
}
