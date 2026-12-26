import { describe, expect, it } from "vitest";
import {
  bucketStartOf,
  bucketStarts,
  comparisonRange,
  periodRange,
} from "../../../src/services/insight-period.js";

describe("periodRange", () => {
  it("gives the week from Monday, the month and the year around a day", () => {
    expect(periodRange("WEEK", "2026-11-29")).toEqual({ first: "2026-11-23", last: "2026-11-29" });
    expect(periodRange("MONTH", "2028-02-10")).toEqual({ first: "2028-02-01", last: "2028-02-29" });
    expect(periodRange("YEAR", "2026-11-29")).toEqual({ first: "2026-01-01", last: "2026-12-31" });
  });
});

describe("comparisonRange", () => {
  it("is the whole period before once the current one is over", () => {
    const november = periodRange("MONTH", "2026-11-10");
    expect(comparisonRange("MONTH", november, "2026-11-30")).toEqual({
      first: "2026-10-01",
      last: "2026-10-31",
    });
  });

  it("stops at the same point while the current period is running", () => {
    const week = periodRange("WEEK", "2026-11-25");
    expect(comparisonRange("WEEK", week, "2026-11-25")).toEqual({
      first: "2026-11-16",
      last: "2026-11-18",
    });
  });

  it("never runs past a shorter month before", () => {
    const march = periodRange("MONTH", "2026-03-30");
    expect(comparisonRange("MONTH", march, "2026-03-30")).toEqual({
      first: "2026-02-01",
      last: "2026-02-28",
    });
  });
});

describe("bars", () => {
  it("are days in a week or month and months in a year", () => {
    expect(bucketStarts("WEEK", periodRange("WEEK", "2026-11-29"))).toHaveLength(7);
    expect(bucketStarts("MONTH", periodRange("MONTH", "2026-11-29"))).toHaveLength(30);
    const months = bucketStarts("YEAR", periodRange("YEAR", "2026-11-29"));
    expect(months).toHaveLength(12);
    expect([months[0], months[11]]).toEqual(["2026-01-01", "2026-12-01"]);
    expect(bucketStartOf("YEAR", "2026-11-29")).toBe("2026-11-01");
    expect(bucketStartOf("MONTH", "2026-11-29")).toBe("2026-11-29");
  });
});
