import type { Schemas } from "../http/contract-types.js";
import type { RecurringTransactionView } from "../services/recurring-transaction.service.js";

export function toRecurringTransactionResponse(
  rule: RecurringTransactionView,
): Schemas["RecurringTransaction"] {
  return {
    id: rule.id,
    type: rule.type,
    amountMinor: rule.amountMinor,
    currency: rule.currency,
    categoryId: rule.categoryId,
    note: rule.note,
    frequency: rule.frequency,
    startDate: rule.startDate,
    endDate: rule.endDate,
    // An ended rule has no next repeat to show.
    nextDate: rule.status === "ENDED" ? null : rule.nextDate,
    status: rule.status,
    createdAt: rule.createdAt.toISOString(),
    updatedAt: rule.updatedAt.toISOString(),
  };
}
