"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { v7 as uuidv7 } from "uuid";
import { useApiClient } from "@/lib/api-client-context";
import { sendOrQueue, type SendOrQueueCallbacks } from "@/lib/offline-writes";
import {
  type CreateTransactionVariables,
  type DeleteTransactionVariables,
  type NewTransactionBody,
  transactionWrites,
  type UpdateTransactionVariables,
} from "./transaction-writes";

/** Money's saves, which wait for a connection when offline (ADR 0025, step 4). */
function useTransactionWrites() {
  return transactionWrites(useApiClient(), useQueryClient());
}

/**
 * Records a transaction. It gets its ID on this device, so a save retried after a lost answer is
 * saved once, and offline it is queued and shown at once.
 */
export function useCreateTransaction() {
  const mutation = useMutation(useTransactionWrites().create);
  return {
    ...mutation,
    save: (body: Omit<NewTransactionBody, "id">, callbacks?: SendOrQueueCallbacks) => {
      const variables: CreateTransactionVariables = { body: { ...body, id: uuidv7() } };
      sendOrQueue(mutation, variables, callbacks);
    },
  };
}

export function useUpdateTransaction() {
  const mutation = useMutation(useTransactionWrites().update);
  return {
    ...mutation,
    save: (variables: UpdateTransactionVariables, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, variables, callbacks);
    },
  };
}

export function useDeleteTransaction() {
  const mutation = useMutation(useTransactionWrites().delete);
  return {
    ...mutation,
    save: (variables: DeleteTransactionVariables, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, variables, callbacks);
    },
  };
}
