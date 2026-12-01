import { describe, expect, it } from "vitest";
import {
  addDays,
  fromDateColumn,
  isCalendarDate,
  monthOf,
  monthRange,
  monthsEndingWith,
  startOfMonth,
  toDateColumn,
  todayInTimeZone,
} from "../../../src/lib/calendar-date.js";

describe("todayInTimeZone", () => {
  it("uses the user's time zone, not UTC", () => {
    // 20:00 UTC is already 01:45 the next day in Nepal (UTC+05:45).
    const instant = new Date("2026-11-28T20:00:00Z");

    expect(todayInTimeZone("Asia/Kathmandu", instant)).toBe("2026-11-29");
    expect(todayInTimeZone("UTC", instant)).toBe("2026-11-28");
  });

  it("throws on an unknown time zone", () => {
    expect(() => todayInTimeZone("Mars/Olympus")).toThrow(RangeError);
  });
});

describe("toDateColumn / fromDateColumn", () => {
  it("round-trips a calendar day", () => {
    expect(fromDateColumn(toDateColumn("2026-02-28"))).toBe("2026-02-28");
  });

  it("rejects malformed and impossible dates", () => {
    expect(() => toDateColumn("2026-2-1")).toThrow(RangeError);
    expect(() => toDateColumn("2026-02-30")).toThrow(RangeError);
  });
});

describe("addDays", () => {
  it("crosses month and year boundaries", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("startOfMonth", () => {
  it("returns the first of this month or an earlier month", () => {
    expect(startOfMonth("2026-11-28")).toBe("2026-11-01");
    expect(startOfMonth("2026-01-15", 2)).toBe("2025-11-01");
  });
});

describe("isCalendarDate", () => {
  it("accepts real days and rejects bad shapes and impossible days", () => {
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2026-02-29")).toBe(false);
    expect(isCalendarDate("2026-2-1")).toBe(false);
  });
});

describe("monthRange", () => {
  it("covers the whole month, including leap days and year ends", () => {
    expect(monthRange("2028-02")).toEqual({ first: "2028-02-01", last: "2028-02-29" });
    expect(monthRange("2026-02")).toEqual({ first: "2026-02-01", last: "2026-02-28" });
    expect(monthRange("2026-12")).toEqual({ first: "2026-12-01", last: "2026-12-31" });
  });
});

describe("monthOf", () => {
  it("is the day's month", () => {
    expect(monthOf("2026-11-28")).toBe("2026-11");
  });
});

describe("monthsEndingWith", () => {
  it("lists the months ending with the given one, oldest first, across a year end", () => {
    expect(monthsEndingWith("2027-02", 4)).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
  });

  it("is just the month itself for a count of one", () => {
    expect(monthsEndingWith("2026-03", 1)).toEqual(["2026-03"]);
  });
});
