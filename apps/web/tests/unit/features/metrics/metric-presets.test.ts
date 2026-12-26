import { describe, expect, it } from "vitest";
import { availablePresetGroups, METRIC_PRESET_GROUPS } from "@/features/metrics/metric-presets";
import { makeMetric } from "@tests/support/metric-fixtures";

describe("availablePresetGroups", () => {
  it("offers everything to someone who tracks nothing", () => {
    expect(availablePresetGroups([])).toEqual(METRIC_PRESET_GROUPS);
  });

  it("leaves out what is already tracked, ignoring case, and groups with nothing left", () => {
    const groups = availablePresetGroups([
      makeMetric({ name: "reading" }),
      makeMetric({ name: "Screen Time" }),
      makeMetric({ name: "Sleep" }),
    ]);

    expect(groups.map((group) => group.name)).toEqual(["Body", "Measurements", "Health", "Mind"]);
    expect(groups[2]?.presets.map((preset) => preset.name)).toEqual([
      "Water",
      "Calories",
      "Protein",
    ]);
  });
});
