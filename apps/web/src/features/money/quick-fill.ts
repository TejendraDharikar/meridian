import type { Category } from "@/features/categories/types";
import type { CalendarDate } from "@/lib/calendar-date";
import { readQuickAdd } from "./quick-add";
import { findCategoryNamedIn, findLastWithNote } from "./quick-add-category";
import type { Transaction } from "./types";
import { MAX_NOTE_LENGTH, NO_CATEGORY, type TransactionFormValues } from "./schemas";

export type MissingPart = "amount" | "date" | "category";

export interface QuickFill {
  values: TransactionFormValues;
  /** Left empty in the values, for the user to fill in. */
  missing: MissingPart[];
}

interface QuickFillInput {
  line: string;
  currency: string;
  today: CalendarDate;
  /** For a line that names no day. */
  defaultDate: CalendarDate;
  /** Expense and income categories together. */
  categories: readonly Category[];
  /** Earlier transactions, to give the same note the same category again. */
  earlier: readonly Transaction[];
}

/** The transaction form's values for one typed line. */
export function toQuickFill({
  line,
  currency,
  today,
  defaultDate,
  categories,
  earlier,
}: QuickFillInput): QuickFill {
  const entry = readQuickAdd(line, currency, today);
  const fitting = categories.filter(({ kind }) => entry.type === null || kind === entry.type);
  const lastCategoryId = findLastWithNote(entry.note, entry.type, earlier)?.categoryId;
  const category =
    fitting.find(({ id }) => id === lastCategoryId) ?? findCategoryNamedIn(entry.note, fitting);
  // "50000 salary" does not say it is income, but its category does.
  const type = entry.type ?? (category?.kind === "INCOME" ? "INCOME" : "EXPENSE");
  return {
    values: {
      type,
      amount: entry.amount ?? "",
      date: entry.unclear.includes("date") ? "" : (entry.date ?? defaultDate),
      categoryId: category?.id ?? NO_CATEGORY,
      note: entry.note.slice(0, MAX_NOTE_LENGTH),
    },
    missing: [...entry.unclear, ...(category ? [] : (["category"] as const))],
  };
}
