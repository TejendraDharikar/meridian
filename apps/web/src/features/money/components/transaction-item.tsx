"use client";

import { useState } from "react";
import { RowActions } from "@/components/ui/row-actions";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { WaitingLabel } from "@/components/ui/waiting-label";
import type { Category } from "@/features/categories/types";
import { formatShortDate } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteTransaction } from "../api/use-transaction-mutations";
import { repeatsTag } from "../recurrence-labels";
import type { RecurrenceFrequency, Transaction } from "../types";
import { TransactionForm } from "./transaction-form";

interface TransactionItemProps {
  transaction: Transaction;
  category: Category | undefined;
  /** How often the rule that recorded it repeats, if a rule did. */
  repeatFrequency?: RecurrenceFrequency | undefined;
  /** True while a save of this transaction waits to reach the server (ADR 0025). */
  isWaiting?: boolean;
}

/** "−NPR 500.00" for money out, "+NPR 500.00" for money in. */
export function formatSignedAmount(transaction: Transaction): string {
  const sign = transaction.type === "EXPENSE" ? "−" : "+";
  return `${sign}${formatMoney(transaction.amountMinor, transaction.currency)}`;
}

/** A name for the row in button labels, e.g. "Edit Food expense on Sat 28 Nov". */
function describeTransaction(transaction: Transaction, category: Category | undefined): string {
  const kind = transaction.type === "EXPENSE" ? "expense" : "income";
  return `${category?.name ?? "Uncategorised"} ${kind} on ${formatShortDate(transaction.date)}`;
}

function ConfirmTransactionDelete({
  transaction,
  description,
  onCancel,
}: {
  transaction: Transaction;
  description: string;
  onCancel: () => void;
}) {
  const deleteTransaction = useDeleteTransaction();
  const kind = transaction.type === "EXPENSE" ? "expense" : "income";
  return (
    <DeleteConfirmation
      label={`Delete ${description}?`}
      isPending={deleteTransaction.isPending}
      errorMessage={
        deleteTransaction.isError
          ? getProblemMessage(deleteTransaction.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deleteTransaction.save({ params: { path: { transactionId: transaction.id } } });
      }}
      onCancel={onCancel}
    >
      Delete this {formatSignedAmount(transaction)} {kind}?
    </DeleteConfirmation>
  );
}

type RowMode = "view" | "edit" | "confirmDelete";

/** One transaction: amount, category, date and note, with edit in place and confirmed delete. */
export function TransactionItem({
  transaction,
  category,
  repeatFrequency,
  isWaiting = false,
}: TransactionItemProps) {
  const [mode, setMode] = useState<RowMode>("view");
  const description = describeTransaction(transaction, category);
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <TransactionForm
          currency={transaction.currency}
          defaultDate={transaction.date}
          transaction={transaction}
          onClose={showView}
        />
      </li>
    );
  }
  if (mode === "confirmDelete") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <ConfirmTransactionDelete
          transaction={transaction}
          description={description}
          onCancel={showView}
        />
      </li>
    );
  }

  return (
    <li className="px-4 pt-3 pb-1 motion-safe:animate-row-in">
      <div className="flex min-w-0 flex-col gap-0.5">
        <span
          className={`font-display text-lg font-bold ${transaction.type === "INCOME" ? "text-accent" : ""}`}
        >
          {formatSignedAmount(transaction)}
        </span>
        <p className="flex flex-wrap items-center gap-x-2 text-sm text-ink/75">
          {category ? (
            <span
              aria-hidden="true"
              className="size-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: category.color }}
            />
          ) : null}
          <span>{category?.name ?? "Uncategorised"}</span>
          {repeatFrequency ? (
            <span className="rounded-full bg-ink/8 px-2 py-0.5 text-xs font-semibold text-ink/80">
              {repeatsTag(repeatFrequency)}
            </span>
          ) : null}
          {isWaiting ? <WaitingLabel /> : null}
        </p>
        {transaction.note ? <p className="text-sm break-words">{transaction.note}</p> : null}
        <RowActions
          className="-ml-3"
          editLabel={`Edit ${description}`}
          deleteLabel={`Delete ${description}`}
          onEdit={() => {
            setMode("edit");
          }}
          onDelete={() => {
            setMode("confirmDelete");
          }}
        />
      </div>
    </li>
  );
}
