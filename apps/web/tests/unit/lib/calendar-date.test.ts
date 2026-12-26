import { describe, expect, it } from "vitest";
import {
  clockTimeInTimeZone,
  addDays,
  addMonths,
  formatLongDate,
  formatMonth,
  formatShortDate,
  isCalendarDate,
  isCalendarMonth,
  monthOf,
  monthRange,
  todayInTimeZone,
} from "@/lib/calendar-date";

describe("calendar-date", () => {
  it("reads the user's clock in 24 hours, also just after midnight", () => {
    expect(clockTimeInTimeZone("Asia/Kathmandu", new Date("2026-12-26T14:15:00Z"))).toBe("20:00");
    expect(clockTimeInTimeZone("Asia/Kathmandu", new Date("2026-12-26T18:20:00Z"))).toBe("00:05");
  });

  it("uses the user's time zone for today", () => {
    const instant = new Date("2026-11-28T20:00:00Z");

    expect(todayInTimeZone("Asia/Kathmandu", instant)).toBe("2026-11-29");
    expect(todayInTimeZone("America/New_York", instant)).toBe("2026-11-28");
  });

  it("adds days across month and year ends", () => {
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
  });

  it("accepts only real calendar days", () => {
    expect(isCalendarDate("2026-11-28")).toBe(true);
    expect(isCalendarDate("2026-02-30")).toBe(false);
    expect(isCalendarDate("28-11-2026")).toBe(false);
  });

  it("formats a long date without shifting the day", () => {
    expect(formatLongDate("2026-11-28")).toBe("Saturday, 28 November 2026");
  });
});

describe("months", () => {
  it("moves across year ends and knows each month's last day", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(monthRange("2028-02")).toEqual({ first: "2028-02-01", last: "2028-02-29" });
  });

  it("validates and formats months", () => {
    expect(isCalendarMonth("2026-11")).toBe(true);
    expect(isCalendarMonth("2026-13")).toBe(false);
    expect(monthOf("2026-11-28")).toBe("2026-11");
    expect(formatMonth("2026-11")).toBe("November 2026");
    expect(formatShortDate("2026-11-28")).toBe("Sat 28 Nov");
  });
});
