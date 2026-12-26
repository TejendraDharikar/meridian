import { describe, expect, it } from "vitest";
import {
  bucketNames,
  comparisonName,
  periodTitle,
  shiftPeriod,
  startOfPeriod,
} from "@/features/insights/periods";

const TODAY = "2026-12-26"; // A Saturday.

describe("startOfPeriod", () => {
  it("starts weeks on Monday, and months and years on their first day", () => {
    expect(startOfPeriod("WEEK", TODAY)).toBe("2026-12-21");
    expect(startOfPeriod("WEEK", "2026-12-21")).toBe("2026-12-21");
    expect(startOfPeriod("WEEK", "2026-12-20")).toBe("2026-12-14");
    expect(startOfPeriod("WEEK", "1969-12-31")).toBe("1969-12-29");
    expect(startOfPeriod("MONTH", TODAY)).toBe("2026-12-01");
    expect(startOfPeriod("YEAR", TODAY)).toBe("2026-01-01");
  });
});

describe("shiftPeriod", () => {
  it("moves by whole periods across year ends", () => {
    expect(shiftPeriod("WEEK", "2026-12-28", 1)).toBe("2027-01-04");
    expect(shiftPeriod("MONTH", "2026-12-01", 1)).toBe("2027-01-01");
    expect(shiftPeriod("MONTH", "2026-01-01", -1)).toBe("2025-12-01");
    expect(shiftPeriod("YEAR", "2026-01-01", -1)).toBe("2025-01-01");
  });
});

describe("names", () => {
  it("titles each kind of period", () => {
    expect(periodTitle("WEEK", "2026-12-21", TODAY)).toBe("21 Dec – 27 Dec");
    expect(periodTitle("WEEK", "2026-12-28", TODAY)).toBe("28 Dec – 3 Jan 2027");
    expect(periodTitle("MONTH", "2026-12-01", TODAY)).toBe("December 2026");
    expect(periodTitle("YEAR", "2026-01-01", TODAY)).toBe("2026");
  });

  it("labels bars briefly and names them in full", () => {
    expect(bucketNames("WEEK", "2026-12-21")).toEqual({ label: "Mon", name: "Mon 21 Dec" });
    expect(bucketNames("MONTH", "2026-12-21")).toEqual({ label: "21", name: "Mon 21 Dec" });
    expect(bucketNames("YEAR", "2026-12-01")).toEqual({ label: "Dec", name: "December 2026" });
  });

  it("says that a running period is compared with the same days", () => {
    expect(comparisonName({ period: "WEEK", isRunning: true })).toBe("the same days last week");
    expect(comparisonName({ period: "MONTH", isRunning: false })).toBe("the month before");
  });
});
