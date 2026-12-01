import type { Category } from "@/features/categories/types";
import type { Budget, Transaction } from "@/features/money/types";

export const TEST_MONTH = "2026-11";

function category(id: number, kind: Category["kind"], name: string, color: string): Category {
  return {
    id: `0194f0c2-0000-7000-8000-0000000001${String(id).padStart(2, "0")}`,
    kind,
    name,
    color,
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
  };
}

export const FOOD = category(1, "EXPENSE", "Food", "#E76F51");
export const RENT = category(2, "EXPENSE", "Rent", "#264653");
export const SALARY = category(3, "INCOME", "Salary", "#0E7C86");

let nextTransactionNumber = 1;

export function makeTransaction(overrides: Partial<Transaction> = {}): Transaction {
  const number = nextTransactionNumber++;
  return {
    id: `0194f0c2-0000-7000-8000-${String(number).padStart(12, "0")}`,
    type: "EXPENSE",
    amountMinor: 50_000,
    currency: "NPR",
    date: "2026-11-15",
    categoryId: null,
    note: null,
    recurringTransactionId: null,
    createdAt: `2026-11-15T00:00:${String(number % 60).padStart(2, "0")}.000Z`,
    updatedAt: "2026-11-15T00:00:00.000Z",
    ...overrides,
  };
}

let nextBudgetNumber = 1;

export function makeBudget(overrides: Partial<Budget> = {}): Budget {
  const number = nextBudgetNumber++;
  return {
    id: `0194f0c2-0000-7000-8000-0000000005${String(number).padStart(2, "0")}`,
    categoryId: FOOD.id,
    amountMinor: 100_000,
    currency: "NPR",
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}
