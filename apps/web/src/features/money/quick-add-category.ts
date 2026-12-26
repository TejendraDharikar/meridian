import type { Category } from "@/features/categories/types";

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
