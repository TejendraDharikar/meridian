// Copied from apps/web/src/features/money/quick-add-category.ts. Keep the two the same; share them on a
// third copy.

import type { TransactionType } from "./transaction-form-schema";
import type { Category, Transaction } from "./types";

function toWords(text: string): string {
  return ` ${text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .join(" ")} `;
}

/** The category whose name is in the note, the longest name first: "Other income" before "Other". */
export function findCategoryNamedIn(
  note: string,
  categories: readonly Category[],
): Category | undefined {
  const words = toWords(note);
  return categories
    .filter(({ name }) => toWords(name).trim() !== "" && words.includes(toWords(name)))
    .toSorted((a, b) => b.name.length - a.name.length)[0];
}

/**
 * The transaction this note was last used for, if it had a category. The newest decides, so a
 * changed mind is followed from the next entry on.
 */
export function findLastWithNote(
  note: string,
  type: TransactionType | null,
  transactions: readonly Transaction[],
): Transaction | undefined {
  const words = toWords(note);
  if (words.trim() === "") return undefined;
  return transactions
    .filter((transaction) => transaction.categoryId !== null)
    .filter((transaction) => type === null || transaction.type === type)
    .filter((transaction) => toWords(transaction.note ?? "") === words)
    .toSorted((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))[0];
}
