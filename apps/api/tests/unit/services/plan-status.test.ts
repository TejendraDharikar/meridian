import { describe, expect, it } from "vitest";
import { derivePlanStatus } from "../../../src/services/plan-status.js";

const TODAY = "2026-11-28";

function plan(startDate: string, endDate: string, completedAt: Date | null = null) {
  return { startDate, endDate, completedAt };
}

describe("derivePlanStatus", () => {
  it.each([
    ["starts tomorrow", plan("2026-11-29", "2026-12-10"), "UPCOMING"],
    ["starts today", plan(TODAY, "2026-12-10"), "IN_PROGRESS"],
    ["ends today", plan("2026-11-01", TODAY), "IN_PROGRESS"],
    ["a one-day plan today", plan(TODAY, TODAY), "IN_PROGRESS"],
    ["ended yesterday", plan("2026-11-01", "2026-11-27"), "OVERDUE"],
    ["done, even if overdue", plan("2026-11-01", "2026-11-02", new Date()), "DONE"],
    ["done before it started", plan("2026-12-01", "2026-12-02", new Date()), "DONE"],
  ])("a plan that %s is %s", (_case, input, expected) => {
    expect(derivePlanStatus(input, TODAY)).toBe(expected);
  });
});
