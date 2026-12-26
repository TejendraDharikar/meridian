import { describe, expect, it } from "vitest";
import { buildBarAxis, labelInterval } from "@/lib/bar-chart";

describe("buildBarAxis", () => {
  it("runs from zero to a round step at or above the highest value", () => {
    const axis = buildBarAxis([3, 7]);

    expect(axis.ticks.map((tick) => tick.value)).toEqual([0, 2, 4, 6, 8]);
    expect(axis.toPercent(4)).toBe(50);
  });

  it("puts gridlines on round numbers of the unit", () => {
    expect(buildBarAxis([200], 60).ticks.map((tick) => tick.value)).toEqual([0, 60, 120, 180, 240]);
  });

  it("still has an axis when everything is zero", () => {
    expect(buildBarAxis([0, 0]).ticks.map((tick) => tick.value)).toEqual([0, 1]);
    expect(buildBarAxis([]).toPercent(0)).toBe(0);
  });

  it("never draws below the baseline", () => {
    expect(buildBarAxis([-5, 5]).toPercent(-5)).toBe(0);
  });
});

describe("labelInterval", () => {
  it("labels every bar of a week and thins out a month", () => {
    expect(labelInterval(7, 600)).toBe(1);
    expect(labelInterval(31, 600)).toBe(5);
    expect(labelInterval(0, 600)).toBe(1);
  });

  it("leaves labels out where a narrow phone has no room for them", () => {
    expect(labelInterval(6, 185)).toBe(2);
    expect(labelInterval(6, 0)).toBe(6);
  });
});
