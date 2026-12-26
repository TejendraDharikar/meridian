// Copied from apps/web/src/features/money/budget-warning.ts. Keep the two the same; share them on
// a third copy.

import { monthOf } from "@/lib/dates";
import type { BudgetProgress, Transaction } from "./types";

/** The expense being typed into the transaction form. */
export interface DraftExpense {
  categoryId: string;
  amountMinor: number;
  currency: string;
  date: string;
}

/** Only the edited transaction's saved values matter: they are already in the budget's spending. */
type SavedTransaction = Pick<
  Transaction,
  "type" | "categoryId" | "amountMinor" | "currency" | "date"
>;

/** True when the saved transaction is already counted in this budget for the draft's month. */
function isCountedInBudget(saved: SavedTransaction, draft: DraftExpense): boolean {
  return (
    saved.type === "EXPENSE" &&
    saved.categoryId === draft.categoryId &&
    saved.currency === draft.currency &&
    monthOf(saved.date) === monthOf(draft.date)
  );
}

/**
 * How far past its limit the budget would be after saving this expense, or null when it stays
 * within it. When editing, the transaction's saved amount is taken out first so it is not counted
 * twice. A budget in another currency is not affected, as on the API.
 */
export function getBudgetOverageMinor(
  budget: BudgetProgress,
  draft: DraftExpense,
  saved?: SavedTransaction,
): number | null {
  if (budget.categoryId !== draft.categoryId || budget.currency !== draft.currency) return null;
  const alreadyCounted = saved && isCountedInBudget(saved, draft) ? saved.amountMinor : 0;
  const spentAfter = budget.spentMinor - alreadyCounted + draft.amountMinor;
  return spentAfter > budget.amountMinor ? spentAfter - budget.amountMinor : null;
}

/** The budgets that need attention this month, over first, then near the limit. */
export function getBudgetsNeedingAttention(budgets: readonly BudgetProgress[]): BudgetProgress[] {
  return [
    ...budgets.filter((budget) => budget.status === "OVER"),
    ...budgets.filter((budget) => budget.status === "NEAR"),
  ];
}
