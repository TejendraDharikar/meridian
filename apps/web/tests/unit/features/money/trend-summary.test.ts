import { describe, expect, it } from "vitest";
import {
  bestMonth,
  describeSpendingChange,
  savingsRatePercent,
  shareOfSpendingPercent,
} from "@/features/money/trend-summary";
import type { MonthTotals } from "@/features/money/types";

function month(name: string, incomeMinor: number, expenseMinor: number): MonthTotals {
  return { month: name, incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
}

/** Intl puts a no-break space after the currency code. */
function plain(text: string | null): string | null {
  return text?.replace(/\u00a0/g, " ") ?? null;
}

describe("savingsRatePercent", () => {
  it("is the share of income kept, negative when spending passed income", () => {
    expect(savingsRatePercent({ incomeMinor: 1_000, netMinor: 250 })).toBe(25);
    expect(savingsRatePercent({ incomeMinor: 1_000, netMinor: -500 })).toBe(-50);
  });

  it("is null without income", () => {
    expect(savingsRatePercent({ incomeMinor: 0, netMinor: -500 })).toBeNull();
  });
});

describe("bestMonth", () => {
  it("is the month with the highest net, skipping empty months", () => {
    const best = month("2026-10", 500, 600);

    expect(bestMonth([month("2026-09", 0, 0), best, month("2026-11", 0, 900)])).toBe(best);
  });

  it("is null when nothing happened", () => {
    expect(bestMonth([month("2026-10", 0, 0)])).toBeNull();
  });
});

describe("shareOfSpendingPercent", () => {
  it("is a whole percent of the period's spending", () => {
    expect(shareOfSpendingPercent(1, 3)).toBe(33);
    expect(shareOfSpendingPercent(5, 0)).toBe(0);
  });
});

describe("describeSpendingChange", () => {
  const months = [month("2026-10", 0, 50_000), month("2026-11", 0, 30_000)];

  it("says how much less or more was spent than the month before", () => {
    expect(plain(describeSpendingChange(months, "NPR", false))).toBe(
      "You spent NPR 200.00 less than in October 2026.",
    );
    expect(plain(describeSpendingChange([...months].reverse(), "NPR", false))).toBe(
      "You spent NPR 200.00 more than in November 2026.",
    );
  });

  it("does not call a month in progress lower, only reports it so far", () => {
    expect(plain(describeSpendingChange(months, "NPR", true))).toBe(
      "So far this month you have spent NPR 300.00. In October 2026 you spent NPR 500.00.",
    );
  });

  it("notices an equal month and needs two months", () => {
    expect(
      describeSpendingChange(
        [months[0], months[0]].flatMap((m) => (m ? [m] : [])),
        "NPR",
        false,
      ),
    ).toBe("You spent the same as in October 2026.");
    expect(describeSpendingChange(months.slice(0, 1), "NPR", false)).toBeNull();
  });
});
