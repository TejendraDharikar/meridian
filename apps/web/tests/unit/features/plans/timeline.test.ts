import { describe, expect, it } from "vitest";
import {
  barGeometry,
  computeTimelineWindow,
  elapsedFraction,
  MIN_WINDOW_DAYS,
  monthTicks,
  percentOf,
} from "@/features/plans/timeline";

const TODAY = "2026-11-28";

describe("computeTimelineWindow", () => {
  it("fits every plan and today with three days of padding", () => {
    const window = computeTimelineWindow(
      [
        { startDate: "2026-10-01", endDate: "2026-11-10" },
        { startDate: "2026-12-01", endDate: "2027-01-15" },
      ],
      TODAY,
    );

    expect(window).toEqual({ start: "2026-09-28", end: "2027-01-18", totalDays: 113 });
  });

  it("always includes today, even when every plan is in the past", () => {
    const window = computeTimelineWindow(
      [{ startDate: "2026-09-01", endDate: "2026-09-30" }],
      TODAY,
    );

    expect(window.start).toBe("2026-08-29");
    expect(window.end).toBe("2026-12-01");
  });

  it("widens short ranges to four weeks, split around them", () => {
    const window = computeTimelineWindow([], TODAY);

    expect(window.totalDays).toBe(MIN_WINDOW_DAYS);
    expect(window.start).toBe("2026-11-15");
    expect(window.end).toBe("2026-12-12");
  });
});

describe("positions", () => {
  const window = { start: "2026-11-01", end: "2026-11-30", totalDays: 30 };

  it("places days and bars across the window", () => {
    expect(percentOf("2026-11-01", window)).toBe(0);
    expect(percentOf("2026-11-16", window)).toBe(50);
    expect(barGeometry({ startDate: "2026-11-01", endDate: "2026-11-30" }, window)).toEqual({
      left: 0,
      width: 100,
    });
    expect(
      barGeometry({ startDate: "2026-11-16", endDate: "2026-11-16" }, window).width,
    ).toBeCloseTo(100 / 30);
  });

  it("measures how much of a plan has passed, counting today", () => {
    const plan = { startDate: "2026-11-21", endDate: "2026-11-30" };

    expect(elapsedFraction(plan, "2026-11-25")).toBe(0.5);
    expect(elapsedFraction(plan, "2026-11-01")).toBe(0);
    expect(elapsedFraction(plan, "2026-12-15")).toBe(1);
  });

  it("puts a tick at each month start inside the window", () => {
    const ticks = monthTicks({ start: "2026-10-20", end: "2027-01-05", totalDays: 78 });

    expect(ticks.map((tick) => [tick.date, tick.label])).toEqual([
      ["2026-11-01", "Nov"],
      ["2026-12-01", "Dec"],
      ["2027-01-01", "Jan"],
    ]);
  });
});
