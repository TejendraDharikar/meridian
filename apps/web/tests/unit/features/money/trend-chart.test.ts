import { describe, expect, it } from "vitest";
import { buildMoneyTrendChart, toBarPath, toNetPath } from "@/features/money/trend-chart";
import { niceStep } from "@/lib/bar-chart";
import type { MonthTotals } from "@/features/money/types";

const SIZE = { width: 300, height: 100 };

function month(name: string, incomeMinor: number, expenseMinor: number): MonthTotals {
  return { month: name, incomeMinor, expenseMinor, netMinor: incomeMinor - expenseMinor };
}

describe("niceStep", () => {
  it.each([
    [100, 25, 50],
    [1_000, 250, 500],
    [7_000, 1_750, 2_000],
    [0, 1, 1],
  ])("splits %i into steps of a round size", (span, _rough, expected) => {
    expect(niceStep(span)).toBe(expected);
  });
});

describe("buildMoneyTrendChart", () => {
  it("puts income left of spent in each month's band, from a shared baseline", () => {
    const chart = buildMoneyTrendChart(
      [month("2026-10", 1_000, 500), month("2026-11", 1_000, 1_000), month("2026-12", 0, 0)],
      SIZE,
    );

    expect(chart.columns.map((column) => column.bandX)).toEqual([0, 100, 200]);
    const [october] = chart.columns;
    expect(october?.income.x).toBeLessThan(october?.spent.x ?? 0);
    expect(october?.income.height).toBe(100);
    expect(october?.spent.height).toBe(50);
    expect(chart.columns[2]?.income.height).toBe(0);
  });

  it("keeps bars thin when there are few months", () => {
    const chart = buildMoneyTrendChart([month("2026-11", 100, 100)], { width: 600, height: 100 });

    expect(chart.columns[0]?.income.width).toBe(24);
  });

  it("drops the axis below zero when a month's net is negative", () => {
    const chart = buildMoneyTrendChart([month("2026-10", 0, 800)], SIZE);

    expect(chart.ticks[0]?.value).toBeLessThan(0);
    expect(chart.baselineY).toBeLessThan(SIZE.height);
    expect(chart.columns[0]?.net.y).toBeGreaterThan(chart.baselineY);
  });

  it("still draws an axis when every month is empty", () => {
    const chart = buildMoneyTrendChart([month("2026-10", 0, 0)], SIZE);

    expect(chart.baselineY).toBe(SIZE.height);
    expect(chart.ticks.map((tick) => tick.value)).toEqual([0, 1]);
  });
});

describe("toBarPath and toNetPath", () => {
  it("draws nothing for an empty bar and rounds only the top corners", () => {
    expect(toBarPath({ x: 0, y: 10, width: 10, height: 0 })).toBe("");
    const path = toBarPath({ x: 0, y: 10, width: 10, height: 50 });
    expect(path.startsWith("M0,60 V14")).toBe(true);
    expect(path.endsWith("V60 Z")).toBe(true);
  });

  it("joins the months' net points left to right", () => {
    const chart = buildMoneyTrendChart([month("2026-10", 100, 0), month("2026-11", 0, 0)], SIZE);

    // Two 150px bands: centres at 75 and 225; November's net of 0 sits on the baseline.
    expect(toNetPath(chart.columns)).toBe(`M75,0 L225,${String(SIZE.height)}`);
  });
});
