import type { Schemas } from "../http/contract-types.js";
import type { TransactionRecord } from "../repositories/transaction.repository.js";

export function toTransactionResponse(transaction: TransactionRecord): Schemas["Transaction"] {
  return {
    id: transaction.id,
    type: transaction.type,
    amountMinor: transaction.amountMinor,
    currency: transaction.currency,
    date: transaction.date,
    categoryId: transaction.categoryId,
    note: transaction.note,
    recurringTransactionId: transaction.recurringTransactionId,
    createdAt: transaction.createdAt.toISOString(),
    updatedAt: transaction.updatedAt.toISOString(),
  };
}
