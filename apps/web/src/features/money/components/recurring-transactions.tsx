"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { NewEntryCard } from "@/components/ui/new-entry-card";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { ListSkeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/features/categories/api/use-categories";
import type { Category } from "@/features/categories/types";
import type { CalendarDate } from "@/lib/calendar-date";
import { useRecurringTransactions } from "../api/use-recurring";
import { countLabel, describeTiming, nextActiveRule, ruleName } from "../recurrence-labels";
import type { RecurringTransaction } from "../types";
import { RecurringForm } from "./recurring-form";
import { RecurringItem } from "./recurring-item";
import { SECTION_ACTION_CLASSES, SectionHeader } from "./section-header";

/** Expense and income categories together, so every rule can find its own. */
function useMoneyCategoriesById(): Map<string, Category> {
  const expense = useCategories("EXPENSE");
  const income = useCategories("INCOME");
  const all = [...(expense.data?.items ?? []), ...(income.data?.items ?? [])];
  return new Map(all.map((category) => [category.id, category]));
}

interface RuleListProps {
  rules: readonly RecurringTransaction[];
  categoriesById: Map<string, Category>;
  today: CalendarDate;
}

/**
 * One line that stands for the whole list while it is closed ("2 repeating · Next: Salary, Tue
 * 1 Dec"), and the list itself once opened. The next repeat is named only while closed, since the
 * open rows show it.
 */
function CollapsibleRules({ rules, categoriesById, today }: RuleListProps) {
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const next = nextActiveRule(rules);
  const nextLabel = next
    ? ` · ${describeTiming(next, today)} for ${ruleName(next, categoriesById.get(next.categoryId ?? ""))}`
    : "";
  return (
    <div className="overflow-hidden rounded-2xl bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3 py-1 pr-1 pl-4">
        <p className="py-2 text-sm">
          <span className="font-semibold">{countLabel(rules.length)}</span>
          {isOpen ? null : nextLabel}
        </p>
        <button
          type="button"
          className={TEXT_BUTTON_CLASSES}
          aria-expanded={isOpen}
          aria-controls={listId}
          onClick={() => {
            setIsOpen((open) => !open);
          }}
        >
          {isOpen ? "Hide" : "Show"}
        </button>
      </div>
      <ul id={listId} hidden={!isOpen} className="divide-y divide-ink/10 border-t border-ink/10">
        {rules.map((rule) => (
          <RecurringItem
            key={rule.id}
            rule={rule}
            category={rule.categoryId ? categoriesById.get(rule.categoryId) : undefined}
            today={today}
          />
        ))}
      </ul>
    </div>
  );
}

function RuleList({ currency, today, isAdding, onCloseAdding }: RecurringBodyProps) {
  const rules = useRecurringTransactions();
  const categoriesById = useMoneyCategoriesById();
  if (rules.isPending) return <ListSkeleton label="Loading repeating transactions…" rows={1} />;
  if (rules.isError) {
    return (
      <LoadError onRetry={() => void rules.refetch()}>
        We could not load your repeating transactions.
      </LoadError>
    );
  }
  const items = rules.data.items;
  return (
    <>
      {isAdding ? (
        <NewEntryCard title="Add a repeating transaction">
          <RecurringForm currency={currency} today={today} onClose={onCloseAdding} />
        </NewEntryCard>
      ) : null}
      {items.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center shadow-sm">
          Nothing repeats yet. Add rent, salary or bills once and they are recorded for you.
        </p>
      ) : (
        <CollapsibleRules rules={items} categoriesById={categoriesById} today={today} />
      )}
    </>
  );
}

interface RecurringTransactionsProps {
  /** The account currency, used for new rules. */
  currency: string;
  today: CalendarDate;
}

interface RecurringBodyProps extends RecurringTransactionsProps {
  isAdding: boolean;
  onCloseAdding: () => void;
}

/**
 * Expenses and income that repeat. Set up once and rarely changed, so the list folds into one line
 * that names the next repeat, leaving the month's transactions near the top.
 */
export function RecurringTransactions({ currency, today }: RecurringTransactionsProps) {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <section aria-labelledby="recurring-heading" className="flex flex-col gap-4">
      <SectionHeader
        id="recurring-heading"
        title="Repeating"
        action={
          isAdding ? null : (
            <Button
              variant="secondary"
              className={SECTION_ACTION_CLASSES}
              aria-label="Add a repeating transaction"
              onClick={() => {
                setIsAdding(true);
              }}
            >
              Add
            </Button>
          )
        }
      />
      <RuleList
        currency={currency}
        today={today}
        isAdding={isAdding}
        onCloseAdding={() => {
          setIsAdding(false);
        }}
      />
    </section>
  );
}
