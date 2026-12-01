import { describe, expect, it } from "vitest";
import {
  deriveRecurringStatus,
  dueRepeats,
  firstRepeatFrom,
  MAX_REPEATS_PER_APPLY,
  nextRepeat,
  type Schedule,
} from "../../../src/services/recurrence.js";

const monthlyOn31: Schedule = { frequency: "MONTHLY", startDate: "2027-01-31" };

describe("nextRepeat", () => {
  it("adds a week for weekly rules, across a month and a year", () => {
    const weekly: Schedule = { frequency: "WEEKLY", startDate: "2026-12-28" };
    expect(nextRepeat("2026-12-28", weekly)).toBe("2027-01-04");
  });

  it("keeps a monthly rule's day, falling on the last day of shorter months", () => {
    expect(nextRepeat("2027-01-31", monthlyOn31)).toBe("2027-02-28");
    expect(nextRepeat("2027-02-28", monthlyOn31)).toBe("2027-03-31");
    expect(nextRepeat("2027-03-31", monthlyOn31)).toBe("2027-04-30");
    expect(nextRepeat("2028-01-31", monthlyOn31)).toBe("2028-02-29");
  });

  it("crosses a year end monthly", () => {
    const monthly: Schedule = { frequency: "MONTHLY", startDate: "2026-11-15" };
    expect(nextRepeat("2026-12-15", monthly)).toBe("2027-01-15");
  });

  it("moves a yearly 29 February to the 28th, and back in a leap year", () => {
    const leapDay: Schedule = { frequency: "YEARLY", startDate: "2028-02-29" };
    expect(nextRepeat("2028-02-29", leapDay)).toBe("2029-02-28");
    expect(nextRepeat("2031-02-28", leapDay)).toBe("2032-02-29");
  });
});

describe("dueRepeats", () => {
  it("lists every repeat up to today and the one after", () => {
    const due = dueRepeats(
      "2026-09-01",
      { frequency: "MONTHLY", startDate: "2026-09-01" },
      "2026-11-29",
      null,
    );

    expect(due).toEqual({
      dates: ["2026-09-01", "2026-10-01", "2026-11-01"],
      nextDate: "2026-12-01",
    });
  });

  it("includes a repeat due today and nothing in the future", () => {
    const schedule: Schedule = { frequency: "WEEKLY", startDate: "2026-11-29" };
    expect(dueRepeats("2026-11-29", schedule, "2026-11-29", null).dates).toEqual(["2026-11-29"]);
    expect(dueRepeats("2026-12-06", schedule, "2026-11-29", null).dates).toEqual([]);
  });

  it("stops at the end date", () => {
    const due = dueRepeats(
      "2026-09-01",
      { frequency: "MONTHLY", startDate: "2026-09-01" },
      "2026-12-31",
      "2026-10-15",
    );

    expect(due).toEqual({ dates: ["2026-09-01", "2026-10-01"], nextDate: "2026-11-01" });
  });

  it("records at most the cap in one apply", () => {
    const due = dueRepeats(
      "2010-01-04",
      { frequency: "WEEKLY", startDate: "2010-01-04" },
      "2026-11-29",
      null,
    );

    expect(due.dates).toHaveLength(MAX_REPEATS_PER_APPLY);
    expect(due.nextDate > (due.dates.at(-1) ?? "")).toBe(true);
  });
});

describe("firstRepeatFrom", () => {
  it("skips repeats missed while paused but keeps one due today", () => {
    const schedule: Schedule = { frequency: "MONTHLY", startDate: "2026-06-01" };
    expect(firstRepeatFrom("2026-08-01", schedule, "2026-11-15")).toBe("2026-12-01");
    expect(firstRepeatFrom("2026-08-01", schedule, "2026-11-01")).toBe("2026-11-01");
  });
});

describe("deriveRecurringStatus", () => {
  it("is ended past the end date, paused when paused, otherwise active", () => {
    expect(
      deriveRecurringStatus({
        nextDate: "2026-12-01",
        endDate: "2026-11-30",
        pausedAt: new Date(),
      }),
    ).toBe("ENDED");
    expect(
      deriveRecurringStatus({ nextDate: "2026-12-01", endDate: null, pausedAt: new Date() }),
    ).toBe("PAUSED");
    expect(
      deriveRecurringStatus({ nextDate: "2026-12-01", endDate: "2026-12-01", pausedAt: null }),
    ).toBe("ACTIVE");
  });
});
