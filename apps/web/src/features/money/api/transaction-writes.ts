import type { components } from "@meridian/contract";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import {
  isAlreadyGone,
  offlineWriteKey,
  offlineWriteOptions,
  type OfflineWriteVariables,
} from "@/lib/offline-writes";
import { refreshMoney } from "./use-money-invalidation";

type Schemas = components["schemas"];

/**
 * A new transaction always carries its device-made ID, so a retried save is saved once, and its
 * currency, so a waiting one shows its amount the way the server will store it.
 */
export type NewTransactionBody = Schemas["CreateTransactionRequest"] & {
  id: string;
  currency: string;
};

export interface CreateTransactionVariables extends OfflineWriteVariables {
  body: NewTransactionBody;
}

export interface UpdateTransactionVariables extends OfflineWriteVariables {
  params: { path: { transactionId: string } };
  body: Schemas["UpdateTransactionRequest"];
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

export const TRANSACTION_WRITE_KEYS = {
  create: offlineWriteKey(TRANSACTION_WRITE.create),
  update: offlineWriteKey(TRANSACTION_WRITE.update),
  delete: offlineWriteKey(TRANSACTION_WRITE.delete),
};

/** The transaction saves that can wait for a connection (ADR 0025, step 4). */
export function transactionWrites(api: ApiClient, queryClient: QueryClient) {
  const refresh = () => refreshMoney(queryClient);
  return {
    create: offlineWriteOptions({
      name: TRANSACTION_WRITE.create,
      refresh,
      send: async ({ body }: CreateTransactionVariables) => {
        const { data, error } = await api.fetchClient.POST("/v1/transactions", { body });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    }),
    update: offlineWriteOptions({
      name: TRANSACTION_WRITE.update,
      refresh,
      send: async ({ params, body }: UpdateTransactionVariables) => {
        const { data, error } = await api.fetchClient.PATCH("/v1/transactions/{transactionId}", {
          params,
          body,
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    }),
    delete: offlineWriteOptions({
      name: TRANSACTION_WRITE.delete,
      refresh,
      send: async ({ params }: DeleteTransactionVariables) => {
        const { error, response } = await api.fetchClient.DELETE(
          "/v1/transactions/{transactionId}",
          {
            params,
          },
        );
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error && !isAlreadyGone(response)) throw error;
      },
    }),
  };
}
