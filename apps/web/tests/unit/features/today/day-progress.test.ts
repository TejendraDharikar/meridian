import { describe, expect, it } from "vitest";
import { combineDayProgress, countMetricsLoggedOn } from "@/features/today/day-progress";
import { makeEntry } from "@tests/support/metric-fixtures";

const DAY = "2026-12-05";

describe("countMetricsLoggedOn", () => {
  it("counts metrics with a value on the day, out of all metrics", () => {
    const entries = new Map([
      ["sleep", [makeEntry({ date: "2026-12-04" }), makeEntry({ date: DAY })]],
      ["water", [makeEntry({ date: "2026-12-04" })]],
      ["mood", []],
    ]);
    expect(countMetricsLoggedOn(entries, DAY)).toEqual({ done: 1, total: 3 });
    expect(countMetricsLoggedOn(new Map(), DAY)).toEqual({ done: 0, total: 0 });
  });
});

describe("combineDayProgress", () => {
  it("reads as activities only when there are no metrics", () => {
    expect(combineDayProgress({ done: 1, total: 2 }, { done: 0, total: 0 })).toEqual({
      done: 1,
      total: 2,
      label: "1 of 2 activities done",
    });
  });

  it("adds logged metrics and says what each part counts", () => {
    expect(combineDayProgress({ done: 0, total: 1 }, { done: 2, total: 4 })).toEqual({
      done: 2,
      total: 5,
      label: "2 of 5 done: 0 of 1 activities, 2 of 4 metrics logged",
    });
  });
});
