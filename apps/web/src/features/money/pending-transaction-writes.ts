import { z } from "zod";
import { type CalendarMonth, monthRange } from "@/lib/calendar-date";
import { TRANSACTION_WRITE } from "./api/transaction-writes";
import type { Transaction } from "./types";

/**
 * Saves of transactions still waiting to reach the server (ADR 0025, step 4), and how a month's
 * list looks once they land. Laid over the server's data like Today's, so a refetch never wipes
 * one. Totals, budgets and trends wait for the server: working them out here would copy its maths.
 */

const transactionTypeSchema = z.enum(["EXPENSE", "INCOME"]);

// Waiting saves are restored from the device, so their variables are read, not trusted.
const newTransactionSchema = z.object({
  id: z.string(),
  type: transactionTypeSchema,
  amountMinor: z.number(),
  currency: z.string(),
  date: z.string(),
  categoryId: z.string().optional(),
  note: z.string().optional(),
});

const transactionChangesSchema = z.object({
  type: transactionTypeSchema.optional(),
  amountMinor: z.number().optional(),
  currency: z.string().optional(),
  date: z.string().optional(),
  categoryId: z.string().nullable().optional(),
  note: z.string().nullable().optional(),
});

const transactionIdSchema = z.object({
  params: z.object({ path: z.object({ transactionId: z.string() }) }),
});

type TransactionChanges = z.infer<typeof transactionChangesSchema>;

export type PendingTransactionWrite =
  | { kind: "create"; transaction: z.infer<typeof newTransactionSchema>; submittedAt: number }
  | { kind: "update"; transactionId: string; changes: TransactionChanges; submittedAt: number }
  | { kind: "delete"; transactionId: string };

/**
 * One waiting save as the Money screen needs it, from its mutation's name and variables.
 * Undefined for any other save, or one whose variables are not in the expected shape.
 */
export function readPendingTransactionWrite(
  name: unknown,
  variables: unknown,
  submittedAt: number,
): PendingTransactionWrite | undefined {
  if (name === TRANSACTION_WRITE.create) {
    const parsed = z.object({ body: newTransactionSchema }).safeParse(variables);
    return parsed.success
      ? { kind: "create", transaction: parsed.data.body, submittedAt }
      : undefined;
  }
  if (name === TRANSACTION_WRITE.update) {
    const parsed = transactionIdSchema
      .extend({ body: transactionChangesSchema })
      .safeParse(variables);
    if (!parsed.success) return undefined;
    const { params, body } = parsed.data;
    return { kind: "update", transactionId: params.path.transactionId, changes: body, submittedAt };
  }
  if (name === TRANSACTION_WRITE.delete) {
    const parsed = transactionIdSchema.safeParse(variables);
    return parsed.success
      ? { kind: "delete", transactionId: parsed.data.params.path.transactionId }
      : undefined;
  }
  return undefined;
}

/** The server stores a blank note as no note. */
function normalizeNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function newTransaction(
  transaction: z.infer<typeof newTransactionSchema>,
  submittedAt: number,
): Transaction {
  const createdAt = new Date(submittedAt).toISOString();
  return {
    ...transaction,
    categoryId: transaction.categoryId ?? null,
    note: normalizeNote(transaction.note),
    recurringTransactionId: null,
    createdAt,
    updatedAt: createdAt,
  };
}

function changedTransaction(
  transaction: Transaction,
  changes: TransactionChanges,
  submittedAt: number,
): Transaction {
  return {
    ...transaction,
    ...changes,
    categoryId: changes.categoryId === undefined ? transaction.categoryId : changes.categoryId,
    note: changes.note === undefined ? transaction.note : normalizeNote(changes.note),
    updatedAt: new Date(submittedAt).toISOString(),
  };
}

/** The server's order: newest day first, then the most recently added first, then by ID. */
function newestFirst(a: Transaction, b: Transaction): number {
  return (
    b.date.localeCompare(a.date) ||
    b.createdAt.localeCompare(a.createdAt) ||
    b.id.localeCompare(a.id)
  );
}

function isInMonth(transaction: Transaction, month: CalendarMonth): boolean {
  const { first, last } = monthRange(month);
  return transaction.date >= first && transaction.date <= last;
}

/**
 * A month's transactions as they will be once every waiting save lands, newest first.
 * `knownTransactions` are ones cached for other months, so one moved here can be shown too.
 */
export function withPendingTransactionWrites(
  items: readonly Transaction[],
  writes: readonly PendingTransactionWrite[],
  month: CalendarMonth,
  knownTransactions: ReadonlyMap<string, Transaction> = new Map(),
): Transaction[] {
  const byId = new Map(items.map((transaction) => [transaction.id, transaction]));
  for (const write of writes) {
    if (write.kind === "create") {
      byId.set(write.transaction.id, newTransaction(write.transaction, write.submittedAt));
    } else if (write.kind === "delete") {
      byId.delete(write.transactionId);
    } else {
      const current = byId.get(write.transactionId) ?? knownTransactions.get(write.transactionId);
      if (current) {
        byId.set(current.id, changedTransaction(current, write.changes, write.submittedAt));
      }
    }
  }
  return [...byId.values()]
    .filter((transaction) => isInMonth(transaction, month))
    .sort(newestFirst);
}

/** IDs of the transactions a waiting save will add, change or remove. */
export function waitingTransactionIds(writes: readonly PendingTransactionWrite[]): Set<string> {
  return new Set(
    writes.map((write) => (write.kind === "create" ? write.transaction.id : write.transactionId)),
  );
}
