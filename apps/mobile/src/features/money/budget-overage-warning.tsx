import { Notice } from "@/components/notice";
import { monthOf } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { getBudgetOverageMinor, type DraftExpense } from "./budget-warning";
import type { Transaction } from "./types";
import { useBudgets } from "./use-budgets";

interface BudgetOverageWarningProps {
  draft: DraftExpense;
  /** The transaction being edited, whose saved amount the budget already counts. */
  saved?: Transaction | undefined;
}

/** Warns while typing that this expense would pass its category's budget. It can still be saved. */
export function BudgetOverageWarning({ draft, saved }: Readonly<BudgetOverageWarningProps>) {
  const { data: budgets } = useBudgets(monthOf(draft.date));
  const budget = budgets?.find(({ categoryId }) => categoryId === draft.categoryId);
  const overageMinor = budget ? getBudgetOverageMinor(budget, draft, saved) : null;
  if (!budget || overageMinor === null) return null;
  const overage = formatMoney(overageMinor, budget.currency);
  const limit = formatMoney(budget.amountMinor, budget.currency);
  return (
    <Notice
      tone="warning"
      message={`This puts ${budget.categoryName} ${overage} over its ${limit} budget.`}
    />
  );
}
