import { describe, expect, it } from "vitest";
import { derivePlanStatus } from "@/features/plans/plan-status";
import { describeTiming } from "@/features/plans/plan-timing";
import { makePlan } from "@tests/support/plan-fixtures";

const TODAY = "2026-11-28";

describe("describeTiming", () => {
  it.each([
    [makePlan({ status: "IN_PROGRESS", endDate: "2026-12-10" }), "12 days left"],
    [makePlan({ status: "IN_PROGRESS", endDate: TODAY }), "Ends today"],
    [makePlan({ status: "UPCOMING", startDate: "2026-11-29" }), "Starts tomorrow"],
    [makePlan({ status: "UPCOMING", startDate: "2026-12-05" }), "Starts in 7 days"],
    [makePlan({ status: "OVERDUE", endDate: "2026-11-27" }), "1 day overdue"],
    [makePlan({ status: "DONE" }), "Completed"],
  ])("describes %#", (plan, expected) => {
    expect(describeTiming(plan, TODAY)).toBe(expected);
  });
});

describe("derivePlanStatus", () => {
  it("matches the API's rules", () => {
    const dates = { startDate: "2026-11-01", endDate: TODAY };

    expect(derivePlanStatus(dates, false, TODAY)).toBe("IN_PROGRESS");
    expect(derivePlanStatus(dates, true, TODAY)).toBe("DONE");
    expect(derivePlanStatus(dates, false, "2026-11-29")).toBe("OVERDUE");
    expect(derivePlanStatus(dates, false, "2026-10-31")).toBe("UPCOMING");
  });
});
