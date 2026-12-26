import type { Choice } from "@/components/choice-group";
import { NO_CATEGORY, type TransactionType } from "./transaction-form-schema";
import type { Category } from "./types";

export const TYPE_CHOICES: readonly Choice<TransactionType>[] = [
  { value: "EXPENSE", label: "Expense" },
  { value: "INCOME", label: "Income" },
];

/** "None" and the categories that fit an expense or an income. */
export function categoryChoices(
  categories: readonly Category[],
  type: TransactionType,
): Choice<string>[] {
  const matching = categories
    .filter((category) => category.kind === type)
    .map((category) => ({ value: category.id, label: category.name }));
  return [{ value: NO_CATEGORY, label: "None" }, ...matching];
}
