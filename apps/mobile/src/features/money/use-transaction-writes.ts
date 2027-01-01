import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { CalendarMonth } from "@/lib/dates";
import { isOfflineWrite, sendOrQueue, type SendOrQueueCallbacks } from "@/lib/offline-writes";
import { useServices } from "@/lib/services";
import {
  readPendingTransactionWrite,
  withPendingTransactionWrites,
  type PendingTransactionWrite,
} from "./pending-transaction-writes";
import {
  transactionWrites,
  type NewTransactionBody,
  type UpdateTransactionVariables,
} from "./transaction-writes";
import type { Transaction } from "./types";
import { useLoadedTransactions } from "./use-money";

/** Money's saves, which wait for a connection when offline (ADR 0028). */
function useTransactionWrites() {
  const { api } = useServices();
  return transactionWrites(api, useQueryClient());
}

/**
 * Records a transaction. It shows at once, because the list includes waiting saves; offline it
 * is queued and the form closes. The month's totals update once the server has it.
 */
export function useAddTransaction() {
  const mutation = useMutation(useTransactionWrites().create);
  return {
    ...mutation,
    save: (body: NewTransactionBody, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, { body }, callbacks);
    },
  };
}

/**
 * Changes a transaction's type, amount, date, category and note. Offline it is queued and the form
 * closes; the totals update once the server has it.
 */
export function useEditTransaction() {
  const mutation = useMutation(useTransactionWrites().update);
  return {
    ...mutation,
    save: (
      transaction: Transaction,
      changes: UpdateTransactionVariables["body"],
      callbacks?: SendOrQueueCallbacks,
    ) => {
      sendOrQueue(
        mutation,
        { params: { path: { transactionId: transaction.id } }, body: changes },
        callbacks,
      );
    },
  };
}

/**
 * Deletes a transaction. It goes from the list at once and comes back if the server refuses;
 * offline the delete waits on the phone.
 */
export function useDeleteTransaction() {
  const mutation = useMutation(useTransactionWrites().delete);
  return {
    ...mutation,
    remove: (transaction: Transaction) => {
      sendOrQueue(mutation, { params: { path: { transactionId: transaction.id } } });
    },
  };
}

/** Transaction saves not yet confirmed by the server, oldest first: queued offline or being sent. */
function usePendingTransactionWrites(): PendingTransactionWrite[] {
  const writes = useMutationState({
    filters: { status: "pending", predicate: isOfflineWrite },
    select: (mutation) =>
      readPendingTransactionWrite(
        mutation.options.mutationKey?.[1],
        mutation.state.variables,
        mutation.state.submittedAt,
      ),
  });
  return useMemo(() => writes.filter((write) => write !== undefined), [writes]);
}

/** A month's loaded transactions with every waiting save laid over them. */
export function useTransactionsWithWaitingSaves(
  month: CalendarMonth | undefined,
  items: readonly Transaction[] | undefined,
): Transaction[] | undefined {
  const writes = usePendingTransactionWrites();
  const loadedTransactions = useLoadedTransactions();
  return useMemo(() => {
    if (!items || !month) return undefined;
    const known = new Map(loadedTransactions().map((transaction) => [transaction.id, transaction]));
    return withPendingTransactionWrites(items, writes, month, known);
  }, [items, writes, month, loadedTransactions]);
}
