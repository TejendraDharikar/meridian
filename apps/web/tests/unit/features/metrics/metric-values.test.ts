import { describe, expect, it } from "vitest";
import {
  describeChange,
  formatChange,
  formatMetricValue,
  getLatestEntries,
  metricValueParts,
  parseMetricValue,
  scaleMaximum,
} from "@/features/metrics/metric-values";
import { withSavedEntry } from "@/features/metrics/optimistic-entry";
import { makeEntry } from "@tests/support/metric-fixtures";

describe("parseMetricValue", () => {
  it("reads decimals and negatives, and refuses blanks, words and huge numbers", () => {
    expect(parseMetricValue(" 7.5 ")).toBe(7.5);
    expect(parseMetricValue("-2")).toBe(-2);
    expect(parseMetricValue("0")).toBe(0);
    expect(parseMetricValue("")).toBeNull();
    expect(parseMetricValue("seven")).toBeNull();
    expect(parseMetricValue("2e9")).toBeNull();
    expect(parseMetricValue("Infinity")).toBeNull();
  });
});

describe("formatting", () => {
  it("shows at most two decimals and the unit when there is one", () => {
    expect(formatMetricValue(7.256, "hours")).toBe("7.26 hours");
    expect(formatMetricValue(1250, null)).toBe("1,250");
  });

  it("shows a rating scale unit as out of its maximum", () => {
    expect(formatMetricValue(2, "1-5")).toBe("2 / 5");
    expect(formatMetricValue(7, "0–10")).toBe("7 / 10");
    expect(metricValueParts(4, "1 - 5")).toEqual({ number: "4", suffix: "/ 5" });
    expect(metricValueParts(72, "kg")).toEqual({ number: "72", suffix: "kg" });
    expect(metricValueParts(3, null)).toEqual({ number: "3", suffix: "" });
  });

  it("only treats a pure number range as a scale", () => {
    expect(scaleMaximum("1-5")).toBe(5);
    expect(scaleMaximum("hours")).toBeNull();
    expect(scaleMaximum("5-a-side")).toBeNull();
    expect(scaleMaximum(null)).toBeNull();
  });

  it("says what a change is compared with", () => {
    const yesterday = makeEntry({ date: "2026-11-27", value: 5 });
    const today = makeEntry({ date: "2026-11-28", value: 2 });
    const weekAgo = makeEntry({ date: "2026-11-21", value: 2 });

    expect(describeChange(today, yesterday, "2026-11-28")).toBe("−3 since yesterday");
    expect(describeChange(today, weekAgo, "2026-11-28")).toBe("No change since Sat 21 Nov");
    // A day later, the same two values are no longer from today and yesterday.
    expect(describeChange(today, yesterday, "2026-11-29")).toBe("−3 since Fri 27 Nov");
  });

  it("signs a change and names no change", () => {
    expect(formatChange(0.5)).toBe("+0.5");
    expect(formatChange(-2)).toBe("−2");
    expect(formatChange(0)).toBe("No change");
  });
});

describe("getLatestEntries", () => {
  it("picks the last two entries of an oldest-first list", () => {
    const older = makeEntry({ date: "2026-11-26" });
    const newer = makeEntry({ date: "2026-11-27" });

    expect(getLatestEntries([older, newer])).toEqual({ latest: newer, previous: older });
    expect(getLatestEntries([])).toEqual({ latest: undefined, previous: undefined });
  });
});

describe("withSavedEntry", () => {
  const page = {
    items: [
      makeEntry({ date: "2026-11-25", value: 1 }),
      makeEntry({ date: "2026-11-27", value: 2 }),
    ],
    nextCursor: null,
  };

  it("replaces the value of an existing day and keeps its id", () => {
    const saved = withSavedEntry(page, "metric", "2026-11-27", 9);

    expect(saved.items.map((entry) => [entry.date, entry.value])).toEqual([
      ["2026-11-25", 1],
      ["2026-11-27", 9],
    ]);
    expect(saved.items[1]?.id).toBe(page.items[1]?.id);
  });

  it("inserts a new day in date order", () => {
    const saved = withSavedEntry(page, "metric", "2026-11-26", 5);

    expect(saved.items.map((entry) => entry.date)).toEqual([
      "2026-11-25",
      "2026-11-26",
      "2026-11-27",
    ]);
    expect(saved.items[1]).toMatchObject({ metricId: "metric", value: 5 });
  });
});
