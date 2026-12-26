import { groupSmallSlices, type RingSlice } from "@/lib/ring-chart";
import { UNCATEGORISED_COLOR, UNCATEGORISED_LABEL } from "./category-colors";
import type { CategorySpend } from "./types";

const OTHER_COLOR = "var(--color-chart-other)";
const UNCATEGORISED_KEY = "uncategorised";

/** The month's spending as slices in the categories' own colours, the smallest joined together. */
export function spendingSlices(
  items: readonly CategorySpend[],
  colorsById: ReadonlyMap<string, string>,
): RingSlice[] {
  const slices = items.map(({ categoryId, categoryName, amountMinor }) => ({
    key: categoryId ?? UNCATEGORISED_KEY,
    label: categoryName ?? UNCATEGORISED_LABEL,
    value: amountMinor,
    color: colorsById.get(categoryId ?? "") ?? UNCATEGORISED_COLOR,
  }));
  return groupSmallSlices(slices, OTHER_COLOR);
}
