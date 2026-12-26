import { useCategories } from "@/features/categories/api/use-categories";

export const UNCATEGORISED_LABEL = "Uncategorised";
export const UNCATEGORISED_COLOR = "#8D99AE";

/** The colour of each expense category; empty until they have loaded. */
export function useExpenseColorsById(): Map<string, string> {
  const categories = useCategories("EXPENSE");
  return new Map((categories.data?.items ?? []).map((category) => [category.id, category.color]));
}
