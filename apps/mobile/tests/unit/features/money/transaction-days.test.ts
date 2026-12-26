// Copied from apps/web/tests/unit/features/money/transaction-days.test.ts.
import { dayHeading, formatDayNet, groupByDay } from "@/features/money/transaction-days";
import { makeTransaction } from "@tests/support/api-data";

describe("groupByDay", () => {
  it("groups consecutive transactions by date, keeping their order", () => {
    const a = makeTransaction({ date: "2026-11-28" });
    const b = makeTransaction({ date: "2026-11-28" });
    const c = makeTransaction({ date: "2026-11-27" });

    expect(groupByDay([a, b, c])).toEqual([
      { date: "2026-11-28", transactions: [a, b] },
      { date: "2026-11-27", transactions: [c] },
    ]);
    expect(groupByDay([])).toEqual([]);
  });
});

describe("dayHeading", () => {
  it("names today and yesterday, and dates the rest", () => {
    expect(dayHeading("2026-11-28", "2026-11-28")).toBe("Today");
    expect(dayHeading("2026-11-27", "2026-11-28")).toBe("Yesterday");
    expect(dayHeading("2026-11-20", "2026-11-28")).toBe("Fri 20 Nov");
  });
});

/** Intl puts a non-breaking space after the currency code; compare with plain spaces. */
function dayNet(...transactions: Parameters<typeof makeTransaction>[0][]): string {
  return formatDayNet(transactions.map((overrides) => makeTransaction(overrides))).replaceAll(
    "\u00a0",
    " ",
  );
}

describe("formatDayNet", () => {
  it("nets income against spending", () => {
    expect(
      dayNet(
        { type: "EXPENSE", amountMinor: 50_000, currency: "NPR" },
        { type: "EXPENSE", amountMinor: 115_000, currency: "NPR" },
        { type: "INCOME", amountMinor: 20_000, currency: "NPR" },
      ),
    ).toBe("−NPR 1,450.00");
  });

  it("shows income as positive, a break-even day without a sign, and each currency apart", () => {
    expect(dayNet({ type: "INCOME", amountMinor: 100, currency: "NPR" })).toBe("+NPR 1.00");
    expect(
      dayNet(
        { type: "INCOME", amountMinor: 100, currency: "NPR" },
        { type: "EXPENSE", amountMinor: 100, currency: "NPR" },
      ),
    ).toBe("NPR 0.00");
    expect(
      dayNet(
        { type: "EXPENSE", amountMinor: 50_000, currency: "NPR" },
        { type: "INCOME", amountMinor: 2_000, currency: "USD" },
      ),
    ).toBe("−NPR 500.00 · +$20.00");
  });
});
