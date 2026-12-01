import { describe, expect, it } from "vitest";
import {
  describeSchedule,
  describeTiming,
  ordinal,
  repeatsTag,
} from "@/features/money/recurrence-labels";
import type { RecurringTransaction } from "@/features/money/types";

const TODAY = "2026-11-29";

function rule(overrides: Partial<RecurringTransaction> = {}): RecurringTransaction {
  return {
    id: "0194f0c2-0000-7000-8000-000000000601",
    type: "EXPENSE",
    amountMinor: 2_500_000,
    currency: "NPR",
    categoryId: null,
    note: null,
    frequency: "MONTHLY",
    startDate: "2026-09-01",
    endDate: null,
    nextDate: "2026-12-01",
    status: "ACTIVE",
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("ordinal", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [31, "31st"],
  ])("%i is %s", (day, expected) => {
    expect(ordinal(day)).toBe(expected);
  });
});

describe("describeSchedule", () => {
  it("names the day each frequency repeats on", () => {
    expect(describeSchedule({ frequency: "MONTHLY", startDate: "2026-09-01" })).toBe(
      "Monthly on the 1st",
    );
    expect(describeSchedule({ frequency: "WEEKLY", startDate: "2026-11-30" })).toBe(
      "Weekly on Mondays",
    );
    expect(describeSchedule({ frequency: "YEARLY", startDate: "2026-03-05" })).toBe(
      "Yearly on 5 March",
    );
  });
});

describe("describeTiming and repeatsTag", () => {
  it("says when the rule next records, or that it is paused or ended", () => {
    expect(describeTiming(rule(), TODAY)).toBe("Next: Tue 1 Dec");
    expect(describeTiming(rule({ nextDate: TODAY }), TODAY)).toBe("Next: today");
    expect(describeTiming(rule({ status: "PAUSED" }), TODAY)).toBe("Paused");
    expect(describeTiming(rule({ status: "ENDED", nextDate: null }), TODAY)).toBe("Ended");
    expect(repeatsTag("WEEKLY")).toBe("Repeats weekly");
  });
});
