import { describe, expect, it } from "vitest";
import {
  buildTrendChart,
  entriesInRange,
  firstDayOfRange,
  toSvgPath,
} from "@/features/metrics/trend-chart";
import { makeEntry } from "@tests/support/metric-fixtures";

const BOX = { width: 100, height: 50, padding: 0 };

function entry(date: string, value: number) {
  return makeEntry({ date, value });
}

describe("firstDayOfRange", () => {
  it("counts today as the last day of the range", () => {
    expect(firstDayOfRange("2026-11-28", 7)).toBe("2026-11-22");
    expect(firstDayOfRange("2026-03-01", 30)).toBe("2026-01-31");
  });
});

describe("entriesInRange", () => {
  it("keeps only days inside the range, oldest first", () => {
    const entries = [entry("2026-11-30", 1), entry("2026-11-25", 2), entry("2026-11-20", 3)];

    expect(entriesInRange(entries, "2026-11-21", "2026-11-30").map((e) => e.date)).toEqual([
      "2026-11-25",
      "2026-11-30",
    ]);
  });
});

describe("buildTrendChart", () => {
  it("places the first day on the left, the last on the right, and higher values higher", () => {
    const chart = buildTrendChart(
      [entry("2026-11-01", 6), entry("2026-11-11", 8)],
      "2026-11-01",
      "2026-11-11",
      BOX,
    );

    expect(chart.points.map(({ x, y }) => [x, y])).toEqual([
      [0, 50],
      [100, 0],
    ]);
    expect(chart).toMatchObject({ min: 6, max: 8 });
  });

  it("breaks the line where a day has no value", () => {
    const chart = buildTrendChart(
      [entry("2026-11-01", 1), entry("2026-11-02", 2), entry("2026-11-04", 3)],
      "2026-11-01",
      "2026-11-04",
      BOX,
    );

    expect(chart.segments.map((run) => run.map((point) => point.date))).toEqual([
      ["2026-11-01", "2026-11-02"],
      ["2026-11-04"],
    ]);
  });

  it("puts a flat series in the middle and handles a one-day range", () => {
    const flat = buildTrendChart(
      [entry("2026-11-01", 5), entry("2026-11-02", 5)],
      "2026-11-01",
      "2026-11-02",
      BOX,
    );
    const oneDay = buildTrendChart([entry("2026-11-01", 5)], "2026-11-01", "2026-11-01", BOX);

    expect(flat.points.map((point) => point.y)).toEqual([25, 25]);
    expect(oneDay.points).toMatchObject([{ x: 0, y: 25 }]);
  });

  it("returns no points or segments when nothing is in range", () => {
    const chart = buildTrendChart([entry("2026-10-01", 5)], "2026-11-01", "2026-11-07", BOX);

    expect(chart).toMatchObject({ points: [], segments: [] });
  });

  it("keeps points inside the padding", () => {
    const chart = buildTrendChart(
      [entry("2026-11-01", 0), entry("2026-11-02", 10)],
      "2026-11-01",
      "2026-11-02",
      { width: 100, height: 50, padding: 5 },
    );

    expect(chart.points.map(({ x, y }) => [x, y])).toEqual([
      [5, 45],
      [95, 5],
    ]);
  });
});

describe("toSvgPath", () => {
  it("moves to the first point and draws lines to the rest", () => {
    const chart = buildTrendChart(
      [entry("2026-11-01", 0), entry("2026-11-02", 10)],
      "2026-11-01",
      "2026-11-02",
      BOX,
    );
    expect(toSvgPath(chart.points)).toBe("M 0.0 50.0 L 100.0 0.0");
  });
});
