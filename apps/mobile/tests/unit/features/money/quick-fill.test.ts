import { toQuickFill } from "@/features/money/quick-fill";
import type { Transaction } from "@/features/money/types";
import { makeCategory, makeTransaction } from "@tests/support/api-data";

const FOOD = makeCategory({ name: "Food" });
const RENT = makeCategory({ name: "Rent" });
const SALARY = makeCategory({ name: "Salary", kind: "INCOME" });

function fill(line: string, earlier: Transaction[] = []) {
  return toQuickFill({
    line,
    currency: "NPR",
    today: "2026-11-15",
    defaultDate: "2026-10-01",
    categories: [FOOD, RENT, SALARY],
    earlier,
  });
}

describe("toQuickFill", () => {
  it("gives a note the category it had last time, also over a category it names", () => {
    const earlier = [makeTransaction({ note: "food for the landlord", categoryId: RENT.id })];

    expect(fill("450 food for the landlord", earlier).values.categoryId).toBe(RENT.id);
    expect(fill("450 food", earlier).values.categoryId).toBe(FOOD.id);
  });

  it("knows income from last time, unless the line says it was spent", () => {
    const earlier = [makeTransaction({ type: "INCOME", note: "tuition", categoryId: SALARY.id })];

    expect(fill("5000 tuition", earlier).values).toMatchObject({
      type: "INCOME",
      categoryId: SALARY.id,
    });
    expect(fill("spent 5000 on tuition", earlier)).toMatchObject({
      values: { type: "EXPENSE", categoryId: "" },
      missing: ["category"],
    });
  });

  it("ignores a remembered category that was deleted", () => {
    const earlier = [makeTransaction({ note: "momo", categoryId: "gone" })];

    expect(fill("450 momo", earlier).missing).toEqual(["category"]);
  });

  it("uses the form's own date when the line names no day", () => {
    expect(fill("450 food").values.date).toBe("2026-10-01");
    expect(fill("450 food today").values.date).toBe("2026-11-15");
  });
});
