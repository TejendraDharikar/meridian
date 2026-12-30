import { findCategoryNamedIn, findLastWithNote } from "@/features/money/quick-add-category";
import { makeCategory, makeTransaction } from "@tests/support/api-data";

const FOOD = makeCategory({ name: "Food" });
const RENT = makeCategory({ name: "Rent" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });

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

describe("findLastWithNote", () => {
  const older = makeTransaction({ note: "Momo", date: "2026-11-01", categoryId: RENT.id });
  const newer = makeTransaction({ note: "momo ", date: "2026-11-10", categoryId: FOOD.id });

  it("takes the newest with the same note, in any case", () => {
    expect(findLastWithNote("MOMO", null, [older, newer])).toBe(newer);
  });

  it("skips other notes, ones without a category and the other type", () => {
    const uncategorised = { ...newer, date: "2026-11-20", categoryId: null };

    expect(findLastWithNote("momo", null, [older, uncategorised])).toBe(older);
    expect(findLastWithNote("momo at lunch", null, [older])).toBeUndefined();
    expect(findLastWithNote("momo", "INCOME", [older])).toBeUndefined();
  });

  it("finds nothing for an empty note", () => {
    expect(findLastWithNote("", null, [{ ...older, note: null }])).toBeUndefined();
  });
});
