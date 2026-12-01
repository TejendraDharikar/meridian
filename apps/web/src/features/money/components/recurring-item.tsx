"use client";

import { useState } from "react";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { FormAlert } from "@/components/ui/form-alert";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import type { Category } from "@/features/categories/types";
import type { CalendarDate } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteRecurring, usePauseRecurring, useResumeRecurring } from "../api/use-recurring";
import { describeSchedule, describeTiming, ruleName } from "../recurrence-labels";
import type { RecurringTransaction } from "../types";
import { RecurringForm } from "./recurring-form";

/** "−NPR 25,000.00" for money out, "+NPR 80,000.00" for money in. */
function signedAmount(rule: RecurringTransaction): string {
  const sign = rule.type === "EXPENSE" ? "−" : "+";
  return `${sign}${formatMoney(rule.amountMinor, rule.currency)}`;
}

function ConfirmRuleDelete({
  rule,
  name,
  onCancel,
}: Readonly<{ rule: RecurringTransaction; name: string; onCancel: () => void }>) {
  const deleteRule = useDeleteRecurring();
  return (
    <DeleteConfirmation
      label={`Stop repeating ${name}?`}
      isPending={deleteRule.isPending}
      errorMessage={
        deleteRule.isError
          ? getProblemMessage(deleteRule.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deleteRule.mutate({ params: { path: { recurringTransactionId: rule.id } } });
      }}
      onCancel={onCancel}
    >
      Stop repeating {name}? Transactions already recorded stay.
    </DeleteConfirmation>
  );
}

/** Pause or Resume, whichever applies; an ended rule has neither. */
function PauseToggle({ rule, name }: Readonly<{ rule: RecurringTransaction; name: string }>) {
  const pause = usePauseRecurring();
  const resume = useResumeRecurring();
  if (rule.status === "ENDED") return null;
  const isPaused = rule.status === "PAUSED";
  const toggle = isPaused ? resume : pause;
  return (
    <>
      <button
        type="button"
        className={TEXT_BUTTON_CLASSES}
        aria-label={`${isPaused ? "Resume" : "Pause"} ${name}`}
        disabled={toggle.isPending}
        onClick={() => {
          toggle.mutate({ params: { path: { recurringTransactionId: rule.id } } });
        }}
      >
        {isPaused ? "Resume" : "Pause"}
      </button>
      {toggle.isError ? (
        <FormAlert>
          {getProblemMessage(toggle.error, "Could not save. Please try again.")}
        </FormAlert>
      ) : null}
    </>
  );
}

type RowMode = "view" | "edit" | "confirmDelete";

interface RecurringItemProps {
  rule: RecurringTransaction;
  category: Category | undefined;
  today: CalendarDate;
}

/** One repeating transaction: amount, what it is, its schedule and next date, and its actions. */
export function RecurringItem({ rule, category, today }: RecurringItemProps) {
  const [mode, setMode] = useState<RowMode>("view");
  const name = ruleName(rule, category);
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <RecurringForm currency={rule.currency} today={today} rule={rule} onClose={showView} />
      </li>
    );
  }
  if (mode === "confirmDelete") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <ConfirmRuleDelete rule={rule} name={name} onCancel={showView} />
      </li>
    );
  }
  const isQuiet = rule.status !== "ACTIVE";
  return (
    <li className="px-4 pt-3 pb-1 motion-safe:animate-row-in">
      <div className={`flex min-w-0 flex-col gap-0.5 ${isQuiet ? "text-ink/75" : ""}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span
            className={`font-display text-lg font-bold ${rule.type === "INCOME" && !isQuiet ? "text-accent" : ""}`}
          >
            {signedAmount(rule)}
          </span>
          <span className="text-sm font-semibold">{describeTiming(rule, today)}</span>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink/75">
          {category ? (
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: category.color }}
            />
          ) : null}
          <span>{category?.name ?? "Uncategorised"}</span>
          <span aria-hidden="true">·</span>
          <span>{describeSchedule(rule)}</span>
        </p>
        {rule.note ? <p className="text-sm break-words">{rule.note}</p> : null}
        <div className="-ml-3 flex flex-wrap">
          <button
            type="button"
            className={TEXT_BUTTON_CLASSES}
            aria-label={`Edit ${name}`}
            onClick={() => {
              setMode("edit");
            }}
          >
            Edit
          </button>
          <PauseToggle rule={rule} name={name} />
          <button
            type="button"
            className={TEXT_BUTTON_CLASSES}
            aria-label={`Delete ${name}`}
            onClick={() => {
              setMode("confirmDelete");
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}
