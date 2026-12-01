import { z } from "zod";
import { isCalendarDate } from "@/lib/calendar-date";
import { minorUnitDigits, parseAmountToMinor } from "@/lib/money";

// Mirrors TransactionNote in openapi.yaml; the API enforces it too.
export const MAX_NOTE_LENGTH = 500;
/** Select value for "no category". */
export const NO_CATEGORY = "";

function amountHintFor(currency: string): string {
  const digits = minorUnitDigits(currency);
  return digits === 0
    ? "Enter a whole amount above 0"
    : `Enter an amount above 0 with up to ${String(digits)} decimals`;
}

function amountField(currency: string) {
  return z
    .string()
    .refine((value) => parseAmountToMinor(value, currency) !== null, amountHintFor(currency));
}

/** The amount is typed as text and checked against the currency's decimal places. */
export function createTransactionFormSchema(currency: string) {
  return z.object({
    type: z.enum(["EXPENSE", "INCOME"]),
    amount: amountField(currency),
    date: z.string().refine(isCalendarDate, "Enter a date"),
    categoryId: z.string(),
    note: z.string().max(MAX_NOTE_LENGTH, `Use at most ${String(MAX_NOTE_LENGTH)} characters`),
  });
}

export type TransactionFormValues = z.infer<ReturnType<typeof createTransactionFormSchema>>;

/** A budget's monthly limit for one expense category. */
export function createBudgetFormSchema(currency: string) {
  return z.object({
    categoryId: z.string().min(1, "Choose a category"),
    amount: amountField(currency),
  });
}

export type BudgetFormValues = z.infer<ReturnType<typeof createBudgetFormSchema>>;

/** Select values for the end date: blank means the rule repeats with no end. */
export const NO_END_DATE = "";

/** A repeating expense or income. The schedule fields only matter when adding a rule. */
export function createRecurringFormSchema(currency: string) {
  return z
    .object({
      type: z.enum(["EXPENSE", "INCOME"]),
      amount: amountField(currency),
      categoryId: z.string(),
      note: z.string().max(MAX_NOTE_LENGTH, `Use at most ${String(MAX_NOTE_LENGTH)} characters`),
      frequency: z.enum(["WEEKLY", "MONTHLY", "YEARLY"]),
      startDate: z.string().refine(isCalendarDate, "Enter a date"),
      endDate: z
        .string()
        .refine((value) => value === NO_END_DATE || isCalendarDate(value), "Enter a date"),
    })
    .refine((values) => values.endDate === NO_END_DATE || values.endDate >= values.startDate, {
      path: ["endDate"],
      error: "The end can't be before the start",
    });
}

export type RecurringFormValues = z.infer<ReturnType<typeof createRecurringFormSchema>>;
