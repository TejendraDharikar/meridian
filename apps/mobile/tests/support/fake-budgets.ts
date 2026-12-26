import type { components } from "@meridian/contract";
import { problem, USER } from "./api-data";
import { json, readFields, type SentRequest } from "./fake-fetch";

type Budget = components["schemas"]["Budget"];
type BudgetProgress = components["schemas"]["BudgetProgress"];
type Category = components["schemas"]["Category"];
type Transaction = components["schemas"]["Transaction"];

const BUDGET_PATH = /^\/v1\/budgets\/([^/]+)$/;
const NEAR_SHARE = 0.8;

let nextBudget = 1;

export function makeBudget(overrides: Partial<Budget> = {}): Budget {
  return {
    id: `0199d5b2-6c7a-7f00-b000-${String(nextBudget++).padStart(12, "0")}`,
    categoryId: "",
    amountMinor: 1_000_000,
    currency: USER.currency,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

function statusOf(spentMinor: number, amountMinor: number): BudgetProgress["status"] {
  if (spentMinor > amountMinor) return "OVER";
  return spentMinor >= amountMinor * NEAR_SHARE ? "NEAR" : "ON_TRACK";
}

/** Budgets that remember changes, measured against the transactions of the month asked for. */
export function createFakeBudgets(
  initial: readonly Budget[],
  categories: readonly Category[],
  transactionsOf: (month: string) => readonly Transaction[],
) {
  const saved = new Map(initial.map((budget) => [budget.id, budget]));

  const progressOf = (budget: Budget, month: string): BudgetProgress => {
    const { id, categoryId, amountMinor, currency } = budget;
    const spentMinor = transactionsOf(month)
      .filter(
        (transaction) =>
          transaction.type === "EXPENSE" &&
          transaction.categoryId === categoryId &&
          transaction.currency === currency,
      )
      .reduce((sum, transaction) => sum + transaction.amountMinor, 0);
    return {
      id,
      categoryId,
      categoryName: categories.find((category) => category.id === categoryId)?.name ?? "",
      amountMinor,
      currency,
      spentMinor,
      remainingMinor: amountMinor - spentMinor,
      status: statusOf(spentMinor, amountMinor),
    };
  };

  const answerList = (request: SentRequest): Response => {
    if (request.method === "GET") {
      const month = request.query.get("month") ?? "";
      const items = [...saved.values()].map((budget) => progressOf(budget, month));
      return json({ month, items });
    }
    const { categoryId, amountMinor } = readFields(request.body);
    const budget = makeBudget({
      categoryId: String(categoryId),
      amountMinor: Number(amountMinor),
    });
    if ([...saved.values()].some((other) => other.categoryId === budget.categoryId)) {
      return problem(409, "Conflict", "This category already has a budget.");
    }
    saved.set(budget.id, budget);
    return json(budget, 201);
  };

  /** Undefined for a request that is not about budgets. */
  const answer = (request: SentRequest): Response | undefined => {
    if (request.path === "/v1/budgets") return answerList(request);
    const id = BUDGET_PATH.exec(request.path)?.[1];
    if (id === undefined) return undefined;
    const budget = saved.get(id);
    if (!budget) return problem(404, "Not Found", "No such budget.");
    if (request.method === "DELETE") {
      saved.delete(id);
      return new Response(null, { status: 204 });
    }
    const changed = { ...budget, amountMinor: Number(readFields(request.body).amountMinor) };
    saved.set(id, changed);
    return json(changed);
  };

  return { answer, saved };
}
