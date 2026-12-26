import { z } from "zod";
import { amountField } from "./amount-field";
import { noteField, TRANSACTION_TYPES } from "./transaction-form-schema";

export const RECURRENCE_FREQUENCIES = ["WEEKLY", "MONTHLY", "YEARLY"] as const;

/** A repeating expense or income. The dates come from Android's calendar, so they are real days. */
export function createRecurringFormSchema(currency: string) {
  return z
    .object({
      type: z.enum(TRANSACTION_TYPES),
      amount: amountField(currency),
      categoryId: z.string(),
      note: noteField,
      frequency: z.enum(RECURRENCE_FREQUENCIES),
      startDate: z.string(),
      endDate: z.string().nullable(),
    })
    .refine(({ startDate, endDate }) => endDate === null || endDate >= startDate, {
      path: ["endDate"],
      error: "The end can't be before the start",
    });
}

export type RecurringFormOutput = z.output<ReturnType<typeof createRecurringFormSchema>>;
