import { describe, expect, it } from "vitest";
import { describeWeekdays, shortWeekday } from "@/features/activities/routine-labels";

describe("describeWeekdays", () => {
  it.each([
    [[1, 2, 3, 4, 5, 6, 7], "Every day"],
    [[5, 4, 3, 2, 1], "Weekdays"],
    [[6, 7], "Weekends"],
    [[1, 3, 5], "Mon, Wed, Fri"],
    [[7], "Sun"],
  ])("%j reads %s", (days, expected) => {
    expect(describeWeekdays(days)).toBe(expected);
  });

  it("names ISO weekdays from Monday", () => {
    expect(shortWeekday(1)).toBe("Mon");
    expect(shortWeekday(7)).toBe("Sun");
  });
});
