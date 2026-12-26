import {
  addDays,
  addMonths,
  formatMinutes,
  formatMonth,
  describeDay,
  formatShortDate,
  monthOf,
  monthsBetween,
  monthRange,
  todayInTimeZone,
  formatClockTime,
  formatFullDate,
} from "@/lib/dates";

describe("todayInTimeZone", () => {
  // 20:00 UTC on the 11th is already 01:45 on the 12th in Kathmandu (UTC+5:45).
  const LATE_EVENING_UTC = new Date("2026-12-11T20:00:00Z");

  it("gives the date where the user lives, not where the phone is", () => {
    expect(todayInTimeZone("Asia/Kathmandu", LATE_EVENING_UTC)).toBe("2026-12-12");
    expect(todayInTimeZone("America/New_York", LATE_EVENING_UTC)).toBe("2026-12-11");
  });
});

describe("formatMinutes", () => {
  it.each([
    [0, "0m"],
    [45, "45m"],
    [60, "1h"],
    [90, "1h 30m"],
  ])("shows %i minutes as %s", (minutes, shown) => {
    expect(formatMinutes(minutes)).toBe(shown);
  });
});

describe("month helpers", () => {
  it("finds a month's first and last day, leap years included", () => {
    expect(monthRange("2026-12")).toEqual({ first: "2026-12-01", last: "2026-12-31" });
    expect(monthRange("2028-02")).toEqual({ first: "2028-02-01", last: "2028-02-29" });
  });

  it("steps across a year end", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(monthOf("2026-12-12")).toBe("2026-12");
  });

  it("formats months and short dates for headings", () => {
    expect(formatMonth("2026-12")).toBe("December 2026");
    expect(formatShortDate("2026-11-20")).toBe("Fri 20 Nov");
  });
});

describe("describeDay", () => {
  it("names the days next to today, and dates the rest", () => {
    expect(describeDay("2026-12-12", "2026-12-12")).toBe("Today");
    expect(describeDay("2026-12-11", "2026-12-12")).toBe("Yesterday");
    expect(describeDay("2026-12-13", "2026-12-12")).toBe("Tomorrow");
    expect(describeDay("2026-12-01", "2026-12-12")).toBe("Tue 1 Dec");
  });
});

describe("formatFullDate", () => {
  it("always shows the year", () => {
    expect(formatFullDate("2026-11-28")).toBe("28 Nov 2026");
  });
});

describe("monthsBetween", () => {
  it.each([
    ["2026-12", "2026-12", 0],
    ["2026-12", "2026-10", -2],
    ["2026-12", "2027-01", 1],
    ["2026-01", "2024-12", -13],
  ])("from %s to %s is %i", (from, to, expected) => {
    expect(monthsBetween(from, to)).toBe(expected);
  });
});

describe("formatClockTime", () => {
  it.each([
    ["00:05", "12:05 am"],
    ["09:00", "9:00 am"],
    ["12:00", "12:00 pm"],
    ["20:05", "8:05 pm"],
  ])("writes %s as %s", (time, expected) => {
    expect(formatClockTime(time)).toBe(expected);
  });
});
