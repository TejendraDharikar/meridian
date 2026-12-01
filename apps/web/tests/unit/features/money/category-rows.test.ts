import { describe, expect, it } from "vitest";
import { buildCategoryRows } from "@/features/money/category-rows";
import type { BudgetProgress } from "@/features/money/types";

const FOOD = "0194f0c2-0000-7000-8000-000000000101";
const RENT = "0194f0c2-0000-7000-8000-000000000102";
const FUN = "0194f0c2-0000-7000-8000-000000000103";

function budget(categoryId: string, spentMinor: number, currency = "NPR"): BudgetProgress {
  return {
    id: `budget-of-${categoryId}`,
    categoryId,
    categoryName: "x",
    amountMinor: 10_000,
    currency,
    spentMinor,
    remainingMinor: 10_000 - spentMinor,
    status: "ON_TRACK",
  };
}

describe("buildCategoryRows", () => {
  it("shows each category once, as a budget row when it has one, largest spending first", () => {
    const rows = buildCategoryRows(
      {
        currency: "NPR",
        items: [
          { categoryId: RENT, categoryName: "Rent", amountMinor: 50_000 },
          { categoryId: FOOD, categoryName: "Food", amountMinor: 9_000 },
          { categoryId: null, categoryName: null, amountMinor: 20_000 },
        ],
      },
      [budget(FOOD, 9_000), budget(FUN, 0)],
    );

    expect(rows.map((row) => [row.kind, row.key])).toEqual([
      ["spend", RENT],
      ["spend", "uncategorised"],
      ["budget", `budget-budget-of-${FOOD}`],
      ["budget", `budget-budget-of-${FUN}`],
    ]);
  });

  it("keeps spending separate from a budget in another currency", () => {
    const rows = buildCategoryRows(
      { currency: "NPR", items: [{ categoryId: FOOD, categoryName: "Food", amountMinor: 9_000 }] },
      [budget(FOOD, 40, "USD")],
    );

    expect(rows.map((row) => row.kind)).toEqual(["spend", "budget"]);
  });
});
