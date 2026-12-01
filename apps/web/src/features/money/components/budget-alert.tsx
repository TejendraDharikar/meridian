"use client";

import type { CalendarMonth } from "@/lib/calendar-date";
import { useBudgets } from "../api/use-money";
import { getBudgetsNeedingAttention } from "../budget-warning";
import { BUDGETS_SECTION_ID } from "../routes";
import type { BudgetProgress } from "../types";

function describeAttention(budget: BudgetProgress): string {
  return budget.status === "OVER"
    ? `${budget.categoryName} is over budget`
    : `${budget.categoryName} is near its limit`;
}

/**
 * One line in the month totals naming the budgets that are over or near their limit, linking to
 * the Budgets section. Nothing shows while loading, on error (Budgets shows that) or when all
 * budgets are on track.
 */
export function BudgetAlert({ month }: Readonly<{ month: CalendarMonth }>) {
  const budgets = useBudgets(month);
  const needingAttention = getBudgetsNeedingAttention(budgets.data?.items ?? []);
  if (needingAttention.length === 0) return null;
  return (
    <p className="border-t border-white/15 pt-4 text-sm font-semibold">
      <a
        href={`#${BUDGETS_SECTION_ID}`}
        className="text-highlight underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-highlight"
      >
        {needingAttention.map(describeAttention).join(" · ")}
      </a>
    </p>
  );
}
