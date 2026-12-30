import { z } from "zod";
import { amountField } from "./amount-field";

// The website's checks (apps/web/src/features/money/schemas.ts). Mirrors TransactionNote in
// openapi.yaml; the API enforces it too.
export const MAX_NOTE_LENGTH = 500;

export const TRANSACTION_TYPES = ["EXPENSE", "INCOME"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** The category choice for "none". */
export const NO_CATEGORY = "";

export const noteField = z
  .string()
  .trim()
  .max(MAX_NOTE_LENGTH, `Use at most ${String(MAX_NOTE_LENGTH)} characters`);

export function createTransactionFormSchema(currency: string) {
  return z.object({
    type: z.enum(TRANSACTION_TYPES),
    amount: amountField(currency),
    categoryId: z.string(),
    note: noteField,
  });
}

export type TransactionFormOutput = z.output<ReturnType<typeof createTransactionFormSchema>>;
