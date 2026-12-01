"use client";

import { useState } from "react";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { RowActions } from "@/components/ui/row-actions";
import { formatMoney } from "@/lib/money";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteBudget } from "../api/use-budget-mutations";
import type { BudgetProgress, BudgetStatus } from "../types";
import { BudgetForm } from "./budget-form";

const PERCENT = 100;

const STATUS_LABELS: Record<BudgetStatus, string> = {
  ON_TRACK: "On track",
  NEAR: "Near the limit",
  OVER: "Over budget",
};

const BAR_CLASSES: Record<BudgetStatus, string> = {
  ON_TRACK: "bg-accent",
  NEAR: "bg-highlight",
  OVER: "bg-danger",
};

const STATUS_TEXT_CLASSES: Record<BudgetStatus, string> = {
  ON_TRACK: "text-ink/75",
  NEAR: "text-warning",
  OVER: "text-danger",
};

/** The filled share of the bar, capped at full once spending passes the limit. */
function filledPercent(budget: BudgetProgress): number {
  return Math.min(budget.spentMinor / budget.amountMinor, 1) * PERCENT;
}

/** "NPR 2,000.00 left", or "NPR 500.00 over" once the limit is passed. */
export function describeRemaining(budget: BudgetProgress): string {
  const amount = formatMoney(Math.abs(budget.remainingMinor), budget.currency);
  return budget.remainingMinor < 0 ? `${amount} over` : `${amount} left`;
}

function BudgetBar({ budget }: Readonly<{ budget: BudgetProgress }>) {
  return (
    <div className="h-3 overflow-hidden rounded-full bg-ink/10" aria-hidden="true">
      <div
        className={`h-full rounded-full transition-[width] duration-700 ease-out motion-reduce:transition-none ${BAR_CLASSES[budget.status]}`}
        style={{ width: `${String(filledPercent(budget))}%` }}
      />
    </div>
  );
}

function ConfirmBudgetDelete({
  budget,
  onCancel,
}: Readonly<{ budget: BudgetProgress; onCancel: () => void }>) {
  const deleteBudget = useDeleteBudget();
  return (
    <DeleteConfirmation
      label={`Delete the ${budget.categoryName} budget?`}
      isPending={deleteBudget.isPending}
      errorMessage={
        deleteBudget.isError
          ? getProblemMessage(deleteBudget.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deleteBudget.mutate({ params: { path: { budgetId: budget.id } } });
      }}
      onCancel={onCancel}
    >
      Delete the {budget.categoryName} budget? Your transactions stay.
    </DeleteConfirmation>
  );
}

type RowMode = "view" | "edit" | "confirmDelete";

interface BudgetItemProps {
  budget: BudgetProgress;
  /** The category's colour, shown as a dot beside its name. */
  color: string | undefined;
}

/** One budget: how much of the limit the month used, with edit in place and confirmed delete. */
export function BudgetItem({ budget, color }: BudgetItemProps) {
  const [mode, setMode] = useState<RowMode>("view");
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <BudgetForm
          currency={budget.currency}
          takenCategoryIds={new Set()}
          budget={budget}
          onClose={showView}
        />
      </li>
    );
  }
  if (mode === "confirmDelete") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <ConfirmBudgetDelete budget={budget} onCancel={showView} />
      </li>
    );
  }

  return (
    <li className="flex flex-col gap-1.5 px-4 pt-4 pb-1 motion-safe:animate-row-in">
      <div className="flex items-baseline justify-between gap-3">
        <span className="flex min-w-0 items-center gap-2 font-semibold">
          {color ? (
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: color }}
            />
          ) : null}
          <span className="truncate">{budget.categoryName}</span>
        </span>
        <span className={`text-sm font-semibold ${STATUS_TEXT_CLASSES[budget.status]}`}>
          {STATUS_LABELS[budget.status]}
        </span>
      </div>
      <BudgetBar budget={budget} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
        <span className="text-ink/75">
          {formatMoney(budget.spentMinor, budget.currency)} of{" "}
          {formatMoney(budget.amountMinor, budget.currency)}
        </span>
        <span className={`font-semibold ${STATUS_TEXT_CLASSES[budget.status]}`}>
          {describeRemaining(budget)}
        </span>
      </div>
      <RowActions
        className="-ml-3"
        editLabel={`Edit the ${budget.categoryName} budget`}
        deleteLabel={`Delete the ${budget.categoryName} budget`}
        onEdit={() => {
          setMode("edit");
        }}
        onDelete={() => {
          setMode("confirmDelete");
        }}
      />
    </li>
  );
}
