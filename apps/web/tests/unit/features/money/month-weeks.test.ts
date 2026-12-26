import { describe, expect, it } from "vitest";
import { weeklyMoneyPairs } from "@/features/money/month-weeks";
import { addDays } from "@/lib/calendar-date";
import { NOTHING } from "@tests/support/insight-fixtures";

type Money = Partial<Record<"incomeMinor" | "expenseMinor", number>>;

/** Every day of November 2026, which starts on a Sunday and ends on a Monday. */
function november(byDate: Record<string, Money>) {
  return Array.from({ length: 30 }, (_, index) => {
    const start = addDays("2026-11-01", index);
    return { start, totals: { ...NOTHING, ...byDate[start] } };
  });
}

describe("weeklyMoneyPairs", () => {
  it("adds up Monday to Sunday and stops at the month's edges", () => {
    const pairs = weeklyMoneyPairs(
      november({
        "2026-11-01": { expenseMinor: 100 },
        "2026-11-02": { incomeMinor: 5_000 },
        "2026-11-08": { expenseMinor: 300 },
        "2026-11-30": { expenseMinor: 40 },
      }),
      "2026-12-05",
    );
    expect(pairs.map(({ name, values }) => [name, ...values])).toEqual([
      ["1 Nov", 0, 100],
      ["2 Nov – 8 Nov", 5_000, 300],
      ["9 Nov – 15 Nov", 0, 0],
      ["16 Nov – 22 Nov", 0, 0],
      ["23 Nov – 29 Nov", 0, 0],
      ["30 Nov", 0, 40],
    ]);
  });

  it("leaves weeks still to come empty, unless something is already entered for them", () => {
    const pairs = weeklyMoneyPairs(november({ "2026-11-30": { expenseMinor: 40 } }), "2026-11-11");
    expect(pairs.map(({ values }) => values)).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
      [null, null],
      [null, null],
      [0, 40],
    ]);
  });
});
