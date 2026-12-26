import { z } from "zod";
import { minorUnitDigits, parseAmountToMinor } from "@/lib/money";

// The website's checks (apps/web/src/features/money/schemas.ts). Mirrors TransactionNote in
// openapi.yaml; the API enforces it too.
const MAX_NOTE_LENGTH = 500;

export const TRANSACTION_TYPES = ["EXPENSE", "INCOME"] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

/** The category choice for "none". */
export const NO_CATEGORY = "";

function amountHintFor(currency: string): string {
  const digits = minorUnitDigits(currency);
  return digits === 0
    ? "Enter a whole amount above 0"
    : `Enter an amount above 0 with up to ${String(digits)} decimals`;
}

/** The amount is typed as text and turned into minor units, never through a float. */
export function createTransactionFormSchema(currency: string) {
  return z.object({
    type: z.enum(TRANSACTION_TYPES),
    amount: z.string().transform((text, context) => {
      const amountMinor = parseAmountToMinor(text.trim(), currency);
      if (amountMinor === null) {
        context.addIssue({ code: "custom", message: amountHintFor(currency) });
        return z.NEVER;
      }
      return amountMinor;
    }),
    categoryId: z.string(),
    note: z
      .string()
      .trim()
      .max(MAX_NOTE_LENGTH, `Use at most ${String(MAX_NOTE_LENGTH)} characters`),
  });
}

export type TransactionFormOutput = z.output<ReturnType<typeof createTransactionFormSchema>>;
