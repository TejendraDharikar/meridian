import type { BudgetProgress, CategorySpend } from "./types";

/** One row of the month's spending list: a category with a budget, or plain spending. */
export type CategoryRow =
  | { kind: "budget"; key: string; spentMinor: number; budget: BudgetProgress }
  | { kind: "spend"; key: string; spentMinor: number; spend: CategorySpend };

const UNCATEGORISED_KEY = "uncategorised";

/**
 * Merges the month's spending by category with the budgets, so each category appears once: as a
 * budget row (which carries its own spending) or as a plain spending row. A budget in another
 * currency than the spending list stays separate, since currencies are never added together.
 * Largest spending first.
 */
export function buildCategoryRows(
  spending: { currency: string; items: readonly CategorySpend[] },
  budgets: readonly BudgetProgress[],
): CategoryRow[] {
  const budgetedIds = new Set(
    budgets
      .filter((budget) => budget.currency === spending.currency)
      .map((budget) => budget.categoryId),
  );
  const budgetRows: CategoryRow[] = budgets.map((budget) => ({
    kind: "budget",
    key: `budget-${budget.id}`,
    spentMinor: budget.spentMinor,
    budget,
  }));
  const spendRows: CategoryRow[] = spending.items
    .filter((item) => item.categoryId === null || !budgetedIds.has(item.categoryId))
    .map((item) => ({
      kind: "spend",
      key: item.categoryId ?? UNCATEGORISED_KEY,
      spentMinor: item.amountMinor,
      spend: item,
    }));
  return [...budgetRows, ...spendRows].sort((a, b) => b.spentMinor - a.spentMinor);
}
