import { formatMinutes, todayInTimeZone } from "@/lib/dates";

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
