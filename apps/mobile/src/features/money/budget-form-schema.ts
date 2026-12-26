import { z } from "zod";
import { amountField } from "./amount-field";

/** A budget's monthly limit for one expense category. */
export function createBudgetFormSchema(currency: string) {
  return z.object({
    categoryId: z.string().min(1, "Choose a category"),
    amount: amountField(currency),
  });
}
