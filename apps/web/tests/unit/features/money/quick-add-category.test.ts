import { describe, expect, it } from "vitest";
import { findCategoryNamedIn } from "@/features/money/quick-add-category";
import { FOOD, RENT, SALARY } from "@tests/support/money-fixtures";

describe("findCategoryNamedIn", () => {
  it("finds a category's name as whole words, in any case", () => {
    expect(findCategoryNamedIn("FOOD, for the week", [RENT, FOOD])).toBe(FOOD);
    expect(findCategoryNamedIn("parental gift", [RENT, FOOD])).toBeUndefined();
  });

  it("prefers the longest name", () => {
    const other = { ...SALARY, name: "Other" };
    const otherIncome = { ...SALARY, name: "Other income" };

    expect(findCategoryNamedIn("other income", [other, otherIncome])).toBe(otherIncome);
  });
});
