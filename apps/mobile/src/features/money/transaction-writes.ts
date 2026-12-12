import type { components } from "@meridian/contract";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import {
  isAlreadyGone,
  offlineWriteOptions,
  type OfflineWriteVariables,
} from "@/lib/offline-writes";
import { moneyKeys } from "./use-money";

/**
 * A new transaction always carries its phone-made ID, so a retried save is saved once, and its
 * currency, so a waiting one shows its amount the way the server will store it.
 */
export type NewTransactionBody = components["schemas"]["CreateTransactionRequest"] & {
  id: string;
  date: string;
  currency: string;
};

export interface CreateTransactionVariables extends OfflineWriteVariables {
  body: NewTransactionBody;
}

export interface UpdateTransactionVariables extends OfflineWriteVariables {
  params: { path: { transactionId: string } };
  body: components["schemas"]["UpdateTransactionRequest"];
}

export interface DeleteTransactionVariables extends OfflineWriteVariables {
  params: { path: { transactionId: string } };
}

/** Names of the transaction saves that can wait offline, as stored with each waiting save. */
export const TRANSACTION_WRITE = {
  create: "createTransaction",
  update: "updateTransaction",
  delete: "deleteTransaction",
} as const;

/** The transaction saves that can wait for a connection (ADR 0028). */
export function transactionWrites(api: ApiClient, queryClient: QueryClient) {
  // Lists and totals both change.
  const refresh = () => queryClient.invalidateQueries({ queryKey: moneyKeys.all });
  return {
    create: offlineWriteOptions({
      name: TRANSACTION_WRITE.create,
      refresh,
      send: async ({ body }: CreateTransactionVariables) =>
        dataOrThrow(await api.POST("/v1/transactions", { body })),
    }),
    update: offlineWriteOptions({
      name: TRANSACTION_WRITE.update,
      refresh,
      send: async ({ params, body }: UpdateTransactionVariables) =>
        dataOrThrow(await api.PATCH("/v1/transactions/{transactionId}", { params, body })),
    }),
    delete: offlineWriteOptions({
      name: TRANSACTION_WRITE.delete,
      refresh,
      send: async ({ params }: DeleteTransactionVariables) => {
        const answer = await api.DELETE("/v1/transactions/{transactionId}", { params });
        // Deleted on another device, or by an earlier send whose answer was lost: done either way.
        if (isAlreadyGone(answer.response)) return;
        throwIfProblem(answer);
      },
    }),
  };
}
