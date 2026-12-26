import { describe, expect, it } from "vitest";
import { countLogged, isDueOn, longestJoinedGap } from "@/features/metrics/log-cadence";
import { makeEntry, makeMetric } from "@tests/support/metric-fixtures";

const DAY = "2026-12-28";

function log(name: string, ...dates: string[]) {
  return { metric: makeMetric({ name }), entries: dates.map((date) => makeEntry({ date })) };
}

describe("isDueOn", () => {
  it("asks for an ordinary metric every day", () => {
    expect(isDueOn(log("Sleep", "2026-12-27"), DAY)).toBe(true);
    expect(isDueOn(log("Sleep", DAY), DAY)).toBe(false);
  });

  it("asks for weight a week after the last one, whatever its capitals", () => {
    expect(isDueOn(log("Weight", "2026-12-22"), DAY)).toBe(false);
    expect(isDueOn(log("WEIGHT", "2026-12-21"), DAY)).toBe(true);
  });

  it("asks for a measurement every four weeks, and when it was never logged", () => {
    expect(isDueOn(log("Waist", "2026-12-01"), DAY)).toBe(false);
    expect(isDueOn(log("Waist", "2026-11-30"), DAY)).toBe(true);
    expect(isDueOn(log("Waist"), DAY)).toBe(true);
  });

  it("ignores values from after the day being looked at", () => {
    expect(isDueOn(log("Weight", "2026-12-29"), DAY)).toBe(true);
  });
});

describe("countLogged", () => {
  it("counts logged metrics out of the ones that belong to the day", () => {
    const logs = [log("Sleep", DAY), log("Water"), log("Weight", "2026-12-26"), log("Waist", DAY)];

    // Weight was logged two days ago, so it is not part of this day.
    expect(countLogged(logs, DAY)).toEqual({ done: 2, total: 3 });
    expect(countLogged([], DAY)).toEqual({ done: 0, total: 0 });
  });
});

it("joins a weekly line over a missed week, but shows a missed day of a daily one", () => {
  expect(longestJoinedGap({ name: "Weight" })).toBe(14);
  expect(longestJoinedGap({ name: "Sleep" })).toBe(1);
});
