import type { Schemas } from "../http/contract-types.js";
import type { BudgetRecord } from "../repositories/budget.repository.js";

export function toBudgetResponse(budget: BudgetRecord): Schemas["Budget"] {
  return {
    id: budget.id,
    categoryId: budget.categoryId,
    amountMinor: budget.amountMinor,
    currency: budget.currency,
    createdAt: budget.createdAt.toISOString(),
    updatedAt: budget.updatedAt.toISOString(),
  };
}
