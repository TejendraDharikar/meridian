import { describe, expect, it } from "vitest";
import {
  type DraftExpense,
  getBudgetOverageMinor,
  getBudgetsNeedingAttention,
} from "@/features/money/budget-warning";
import type { BudgetProgress } from "@/features/money/types";

const FOOD_ID = "0194f0c2-0000-7000-8000-000000000101";
const RENT_ID = "0194f0c2-0000-7000-8000-000000000102";

function budget(overrides: Partial<BudgetProgress> = {}): BudgetProgress {
  return {
    id: "0194f0c2-0000-7000-8000-000000000501",
    categoryId: FOOD_ID,
    categoryName: "Food",
    amountMinor: 100_000,
    currency: "NPR",
    spentMinor: 70_000,
    remainingMinor: 30_000,
    status: "ON_TRACK",
    ...overrides,
  };
}

function draft(amountMinor: number, overrides: Partial<DraftExpense> = {}): DraftExpense {
  return { categoryId: FOOD_ID, amountMinor, currency: "NPR", date: "2026-11-20", ...overrides };
}

describe("getBudgetOverageMinor", () => {
  it("is null while the expense keeps the budget within its limit, even exactly at it", () => {
    expect(getBudgetOverageMinor(budget(), draft(10_000))).toBeNull();
    expect(getBudgetOverageMinor(budget(), draft(30_000))).toBeNull();
  });

  it("is how far past the limit the expense would take the budget", () => {
    expect(getBudgetOverageMinor(budget(), draft(30_001))).toBe(1);
    expect(getBudgetOverageMinor(budget(), draft(60_000))).toBe(30_000);
  });

  it("ignores another category or another currency", () => {
    expect(getBudgetOverageMinor(budget(), draft(999_999, { categoryId: RENT_ID }))).toBeNull();
    expect(getBudgetOverageMinor(budget(), draft(999_999, { currency: "USD" }))).toBeNull();
  });

  it("does not count an edited expense twice", () => {
    const saved = {
      type: "EXPENSE",
      categoryId: FOOD_ID,
      amountMinor: 20_000,
      currency: "NPR",
      date: "2026-11-02",
    } as const;

    // 70,000 spent includes the saved 20,000; raising it to 50,000 makes 100,000.
    expect(getBudgetOverageMinor(budget(), draft(50_000), saved)).toBeNull();
    expect(getBudgetOverageMinor(budget(), draft(50_500), saved)).toBe(500);
  });

  it("counts the whole amount when the edit moves an expense in from elsewhere", () => {
    const base = { amountMinor: 20_000, currency: "NPR", date: "2026-11-02" } as const;
    const moves = [
      { ...base, type: "EXPENSE", categoryId: RENT_ID },
      { ...base, type: "INCOME", categoryId: FOOD_ID },
      { ...base, type: "EXPENSE", categoryId: FOOD_ID, date: "2026-10-31" },
      { ...base, type: "EXPENSE", categoryId: null },
    ] as const;

    for (const saved of moves) {
      expect(getBudgetOverageMinor(budget(), draft(31_000), saved)).toBe(1_000);
    }
  });
});

describe("getBudgetsNeedingAttention", () => {
  it("lists budgets over their limit first, then those near it, and skips the rest", () => {
    const near = budget({ categoryName: "Fun", status: "NEAR" });
    const over = budget({ categoryName: "Rent", status: "OVER" });

    expect(getBudgetsNeedingAttention([budget(), near, over])).toEqual([over, near]);
  });
});
