"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { NewEntryCard } from "@/components/ui/new-entry-card";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/features/categories/api/use-categories";
import type { CalendarMonth } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { useBudgets, useSpendByCategory } from "../api/use-money";
import { buildCategoryRows } from "../category-rows";
import { BUDGETS_SECTION_ID } from "../routes";
import type { CategorySpend } from "../types";
import { BudgetForm } from "./budget-form";
import { BudgetItem } from "./budget-item";
import { SECTION_ACTION_CLASSES, SectionHeader } from "./section-header";

const UNCATEGORISED_LABEL = "Uncategorised";
const UNCATEGORISED_COLOR = "#8D99AE";
const PERCENT = 100;

function useExpenseColorsById(): Map<string, string> {
  const categories = useCategories("EXPENSE");
  return new Map((categories.data?.items ?? []).map((category) => [category.id, category.color]));
}

interface SpendRowProps {
  item: CategorySpend;
  largestMinor: number;
  currency: string;
  color: string;
}

/** A category without a budget: its spending as a bar against the largest, and "Set budget". */
function SpendRow({ item, largestMinor, currency, color }: SpendRowProps) {
  const hasDrawn = useHasDrawn();
  const [isSettingBudget, setIsSettingBudget] = useState(false);
  const name = item.categoryName ?? UNCATEGORISED_LABEL;
  const width = largestMinor === 0 ? 0 : (item.amountMinor / largestMinor) * PERCENT;

  if (isSettingBudget && item.categoryId) {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <BudgetForm
          currency={currency}
          takenCategoryIds={new Set()}
          presetCategory={{ id: item.categoryId, name }}
          onClose={() => {
            setIsSettingBudget(false);
          }}
        />
      </li>
    );
  }
  return (
    <li className="flex flex-col gap-1.5 px-4 pt-4 pb-1">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 font-semibold">
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: color }}
          />
          <span className="break-words">{name}</span>
        </span>
        <span className="font-display font-semibold">
          {formatMoney(item.amountMinor, currency)}
        </span>
      </div>
      <div className="h-3 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none"
          style={{ width: `${String(hasDrawn ? width : 0)}%`, backgroundColor: color }}
        />
      </div>
      {item.categoryId ? (
        <button
          type="button"
          className={`${TEXT_BUTTON_CLASSES} -ml-3 self-start`}
          aria-label={`Set budget for ${name}`}
          onClick={() => {
            setIsSettingBudget(true);
          }}
        >
          Set budget
        </button>
      ) : (
        // Keeps rows the same height as those with a button.
        <span className="min-h-11" aria-hidden="true" />
      )}
    </li>
  );
}

interface CategorySpendingProps {
  month: CalendarMonth;
  /** The account currency, used for new budgets. */
  currency: string;
}

/**
 * The month's spending by category, largest first. A category with a budget shows how much of
 * its limit is used; one without shows its spending and can be given a budget in place.
 */
export function CategorySpending({ month, currency }: CategorySpendingProps) {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <section
      id={BUDGETS_SECTION_ID}
      aria-labelledby="spending-heading"
      className="flex scroll-mt-24 flex-col gap-4"
    >
      <SectionHeader
        id="spending-heading"
        title="Spending by category"
        action={
          isAdding ? null : (
            <Button
              variant="secondary"
              className={SECTION_ACTION_CLASSES}
              onClick={() => {
                setIsAdding(true);
              }}
            >
              Set a budget
            </Button>
          )
        }
      />
      <SpendingList
        month={month}
        currency={currency}
        isAdding={isAdding}
        onCloseAdding={() => {
          setIsAdding(false);
        }}
      />
    </section>
  );
}

interface SpendingListProps extends CategorySpendingProps {
  /** Whether the "Set a budget" form is open above the list. */
  isAdding: boolean;
  onCloseAdding: () => void;
}

function SpendingList({ month, currency, isAdding, onCloseAdding }: SpendingListProps) {
  const spending = useSpendByCategory(month);
  const budgets = useBudgets(month);
  const colorsById = useExpenseColorsById();

  if (spending.isPending || budgets.isPending) {
    return (
      <div className="rounded-2xl bg-surface p-5 shadow-sm">
        <LinesSkeleton label="Loading spending…" lines={4} />
      </div>
    );
  }
  if (spending.isError || budgets.isError) {
    return (
      <LoadError
        onRetry={() => {
          void spending.refetch();
          void budgets.refetch();
        }}
      >
        We could not load your spending.
      </LoadError>
    );
  }

  const rows = buildCategoryRows(spending.data, budgets.data.items);
  const largestSpendMinor = Math.max(
    0,
    ...rows.flatMap((row) => (row.kind === "spend" ? [row.spentMinor] : [])),
  );
  const takenCategoryIds = new Set(budgets.data.items.map((budget) => budget.categoryId));
  return (
    <>
      {isAdding ? (
        <NewEntryCard title="Add a budget">
          <BudgetForm
            currency={currency}
            takenCategoryIds={takenCategoryIds}
            onClose={onCloseAdding}
          />
        </NewEntryCard>
      ) : null}
      {rows.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center shadow-sm">
          No spending recorded this month.
        </p>
      ) : (
        <ul className="divide-y divide-ink/10 overflow-hidden rounded-2xl bg-surface shadow-sm">
          {rows.map((row) =>
            row.kind === "budget" ? (
              <BudgetItem
                key={row.key}
                budget={row.budget}
                color={colorsById.get(row.budget.categoryId)}
              />
            ) : (
              <SpendRow
                key={row.key}
                item={row.spend}
                largestMinor={largestSpendMinor}
                currency={spending.data.currency}
                color={colorsById.get(row.spend.categoryId ?? "") ?? UNCATEGORISED_COLOR}
              />
            ),
          )}
        </ul>
      )}
    </>
  );
}
