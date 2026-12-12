import type { components } from "@meridian/contract";
import { useMutation, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { dataOrThrow } from "@/lib/api-result";
import type { CalendarMonth } from "@/lib/dates";
import { useServices } from "@/lib/services";
import { moneyKeys, type Transaction } from "./use-money";

type TransactionPage = components["schemas"]["TransactionPage"];
type MonthTransactions = InfiniteData<TransactionPage, string | undefined>;

export interface AddTransactionVariables {
  body: components["schemas"]["CreateTransactionRequest"] & { id: string; date: string };
  /** The user's currency, which the server uses when the body names none. */
  currency: string;
}

/** The row to show while the save is on its way; the reload after it brings the saved one. */
function draftTransaction({ body, currency }: AddTransactionVariables): Transaction {
  const now = new Date().toISOString();
  return {
    id: body.id,
    type: body.type,
    amountMinor: body.amountMinor,
    currency: body.currency ?? currency,
    date: body.date,
    categoryId: body.categoryId ?? null,
    note: body.note ?? null,
    recurringTransactionId: null,
    createdAt: now,
    updatedAt: now,
  };
}

function withoutTransaction(data: MonthTransactions, id: string): MonthTransactions {
  return {
    ...data,
    pages: data.pages.map((page) => ({
      ...page,
      items: page.items.filter((transaction) => transaction.id !== id),
    })),
  };
}

/** Puts a transaction first on the first page: the list is newest first. */
function withTransactionFirst(
  data: MonthTransactions,
  transaction: Transaction,
): MonthTransactions {
  const rest = withoutTransaction(data, transaction.id);
  return {
    ...rest,
    pages: rest.pages.map((page, index) =>
      index === 0 ? { ...page, items: [transaction, ...page.items] } : page,
    ),
  };
}

/**
 * Records a transaction in the month. It shows at once and goes again if the save fails; then
 * the month's list and totals reload, so the totals include it.
 */
export function useAddTransaction(month: CalendarMonth) {
  const { api } = useServices();
  const queryClient = useQueryClient();
  const queryKey = moneyKeys.transactions(month);

  return useMutation({
    mutationFn: async ({ body }: AddTransactionVariables) =>
      dataOrThrow(await api.POST("/v1/transactions", { body })),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<MonthTransactions>(queryKey, (data) =>
        data ? withTransactionFirst(data, draftTransaction(variables)) : data,
      );
    },
    onError: (_error, { body }) => {
      queryClient.setQueryData<MonthTransactions>(queryKey, (data) =>
        data ? withoutTransaction(data, body.id) : data,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: moneyKeys.all }),
  });
}
