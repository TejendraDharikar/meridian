import { z } from "zod";
import { monthRange, type CalendarMonth } from "@/lib/dates";
import { TRANSACTION_WRITE } from "./transaction-writes";
import type { Transaction } from "./types";

/**
 * Transaction saves still waiting to reach the server (ADR 0028), and how a month's list looks
 * once they land. Laid over the server's data like Today's, so a refetch never wipes one. Totals
 * wait for the server: working them out here would copy its maths. A trimmed copy of the
 * website's pending-transaction-writes.ts.
 */

// Waiting saves are restored from the phone, so their variables are read, not trusted.
const newTransactionSchema = z.object({
  id: z.string(),
  type: z.enum(["EXPENSE", "INCOME"]),
  amountMinor: z.number(),
  currency: z.string(),
  date: z.string(),
  categoryId: z.string().optional(),
  note: z.string().optional(),
});

const transactionChangesSchema = z.object({
  type: z.enum(["EXPENSE", "INCOME"]).optional(),
  amountMinor: z.number().optional(),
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

function newTransaction(
  transaction: z.infer<typeof newTransactionSchema>,
  submittedAt: number,
): Transaction {
  const createdAt = new Date(submittedAt).toISOString();
  return {
    ...transaction,
    categoryId: transaction.categoryId ?? null,
    note: transaction.note ?? null,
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
    note: changes.note === undefined ? transaction.note : changes.note,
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
 * `knownTransactions` are ones saved on the phone for other months, so one moved here shows too.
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
