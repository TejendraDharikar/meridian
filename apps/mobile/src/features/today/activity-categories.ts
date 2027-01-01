import type { Choice } from "@/components/choice-group";
import { useCategoriesById } from "@/features/money/use-money";

/** The category choice for "none". */
export const NO_CATEGORY = "";

/** "None" and the activity categories, for an activity or a routine. */
export function useActivityCategoryChoices(): Choice<string>[] {
  const categories = useCategoriesById();
  const choices = [...(categories.data?.values() ?? [])]
    .filter(({ kind }) => kind === "ACTIVITY")
    .map(({ id, name }) => ({ value: id, label: name }));
  return [{ value: NO_CATEGORY, label: "None" }, ...choices];
}
