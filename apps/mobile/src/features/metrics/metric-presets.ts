// Copied from apps/web/src/features/metrics/metric-presets.ts. Keep the two the same; share them on a third copy.

import type { Metric } from "./types";

/** A metric ready to add with one tap. A goal is only a suggestion; it can be edited or removed. */
export type MetricPreset = Pick<Metric, "name" | "goalMin" | "goalMax"> & { unit: string };

export interface MetricPresetGroup {
  name: string;
  presets: readonly MetricPreset[];
}

const RATING = "1-5";

/** The Body page finds its values by these names, which are unique per user (ADR 0040). */
export const WEIGHT_NAME = "Weight";
export const WAIST_NAME = "Waist";
export const MEASUREMENT_NAMES = [WAIST_NAME, "Chest", "Hips", "Upper arm", "Thigh"] as const;

function preset(
  name: string,
  unit: string,
  goal: { atLeast?: number; atMost?: number } = {},
): MetricPreset {
  return { name, unit, goalMin: goal.atLeast ?? null, goalMax: goal.atMost ?? null };
}

export const WEIGHT_PRESET = preset(WEIGHT_NAME, "kg");
export const MEASUREMENT_PRESETS: readonly MetricPreset[] = MEASUREMENT_NAMES.map((name) =>
  preset(name, "cm"),
);

/**
 * The library. Numbers that depend on the person, such as weight or calories, come without a goal.
 */
export const METRIC_PRESET_GROUPS: readonly MetricPresetGroup[] = [
  {
    name: "Body",
    presets: [
      WEIGHT_PRESET,
      preset("Body fat", "%"),
      preset("Resting heart rate", "bpm"),
      preset("Steps", "steps", { atLeast: 8000 }),
    ],
  },
  { name: "Measurements", presets: MEASUREMENT_PRESETS },
  {
    name: "Health",
    presets: [
      preset("Sleep", "hours", { atLeast: 7 }),
      preset("Water", "glasses", { atLeast: 8 }),
      preset("Calories", "kcal"),
      preset("Protein", "g"),
    ],
  },
  {
    name: "Mind",
    presets: [
      preset("Mood", RATING),
      preset("Energy", RATING),
      preset("Stress", RATING),
      preset("Meditation", "minutes", { atLeast: 10 }),
    ],
  },
  {
    name: "Habits",
    presets: [
      preset("Reading", "minutes", { atLeast: 20 }),
      preset("Screen time", "hours", { atMost: 3 }),
    ],
  },
];

/** The library without what the user already tracks (names are unique, ignoring case). */
export function availablePresetGroups(metrics: readonly Metric[]): MetricPresetGroup[] {
  const taken = new Set(metrics.map((metric) => metric.name.toLowerCase()));
  return METRIC_PRESET_GROUPS.map((group) => ({
    ...group,
    presets: group.presets.filter(({ name }) => !taken.has(name.toLowerCase())),
  })).filter((group) => group.presets.length > 0);
}
