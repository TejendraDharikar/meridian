"use client";

import { monthOf } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import { useBudgets } from "../api/use-money";
import { type DraftExpense, getBudgetOverageMinor } from "../budget-warning";
import type { Transaction } from "../types";

interface BudgetOverageWarningProps {
  draft: DraftExpense;
  /** The transaction being edited, whose saved amount the budget already counts. */
  saved?: Transaction | undefined;
}

/**
 * Warns while typing that this expense would take its category past its budget. It only warns;
 * the transaction can still be saved.
 */
export function BudgetOverageWarning({ draft, saved }: BudgetOverageWarningProps) {
  const budgets = useBudgets(monthOf(draft.date));
  const budget = budgets.data?.items.find((item) => item.categoryId === draft.categoryId);
  const overageMinor = budget ? getBudgetOverageMinor(budget, draft, saved) : null;
  return (
    // Polite, so typing each digit does not interrupt a screen reader.
    <div role="status">
      {budget && overageMinor !== null ? (
        <p className="rounded-xl bg-warning/12 px-4 py-3 text-sm font-medium text-warning">
          This puts {budget.categoryName} {formatMoney(overageMinor, budget.currency)} over its{" "}
          {formatMoney(budget.amountMinor, budget.currency)} budget.
        </p>
      ) : null}
    </div>
  );
}
