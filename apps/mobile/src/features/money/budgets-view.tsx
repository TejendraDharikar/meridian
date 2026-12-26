import { useState } from "react";
import { Text } from "react-native";
import { Button } from "@/components/button";
import { Notice } from "@/components/notice";
import type { CalendarMonth } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { BudgetCard } from "./budget-card";
import { BudgetForm } from "./budget-form";
import type { BudgetProgress, Category } from "./types";
import { useBudgets } from "./use-budgets";
import { useCategoriesById } from "./use-money";

const LOAD_FAILED = "Could not load your budgets. Pull down to try again.";
const NO_BUDGETS =
  "No budgets yet. Set a monthly limit for a category, and see how much of it is left.";

/** Expense categories that can still get a budget: each has at most one. */
function withoutBudget(
  categories: Iterable<Category>,
  budgets: readonly BudgetProgress[],
): Category[] {
  const taken = new Set(budgets.map(({ categoryId }) => categoryId));
  return [...categories].filter(({ id, kind }) => kind === "EXPENSE" && !taken.has(id));
}

interface BudgetsViewProps {
  /** The month whose spending is measured against the limits. */
  month: CalendarMonth;
  /** Currency for a new budget. */
  currency: string;
}

/** Monthly limits per category, and how much of each the month used. */
export function BudgetsView({ month, currency }: Readonly<BudgetsViewProps>) {
  const colors = useColors();
  const { data: budgets, error } = useBudgets(month);
  const categories = useCategoriesById();
  const [isAdding, setIsAdding] = useState(false);
  const available = withoutBudget(categories.data?.values() ?? [], budgets ?? []);

  return (
    <>
      {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
      {isAdding ? (
        <BudgetForm
          currency={currency}
          categories={available}
          onClose={() => {
            setIsAdding(false);
          }}
        />
      ) : null}
      {budgets && !isAdding && available.length > 0 ? (
        <Button
          label="Add budget"
          onPress={() => {
            setIsAdding(true);
          }}
        />
      ) : null}
      {budgets?.length === 0 && !isAdding ? (
        <Text style={{ color: colors.inkMuted }}>{NO_BUDGETS}</Text>
      ) : null}
      {budgets?.map((budget) => (
        <BudgetCard key={budget.id} budget={budget} />
      ))}
      {budgets || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
    </>
  );
}
