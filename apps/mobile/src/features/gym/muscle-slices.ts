import type { RingSlice } from "@/lib/ring-chart";
import type { Colors } from "@/lib/theme";
import type { GymTrend, MuscleGroup } from "./types";
import { MUSCLE_GROUP_LABELS } from "./units";

/**
 * Each muscle group keeps its colour whatever else was trained, the same one as on the website.
 * The order is the one the colours were checked in for colour-blind readers.
 */
const MUSCLE_GROUP_COLORS: readonly (readonly [MuscleGroup, keyof Colors])[] = [
  ["CHEST", "sliceBlue"],
  ["BACK", "sliceOrange"],
  ["SHOULDERS", "sliceTeal"],
  ["ARMS", "sliceAmber"],
  ["LEGS", "slicePink"],
  ["CORE", "sliceGreen"],
  ["FULL_BODY", "sliceViolet"],
];

/** The sets each muscle group got, as slices of all sets. */
export function muscleGroupSlices(groups: GymTrend["muscleGroups"], colors: Colors): RingSlice[] {
  return MUSCLE_GROUP_COLORS.map(([muscleGroup, color]) => ({
    key: muscleGroup,
    label: MUSCLE_GROUP_LABELS[muscleGroup],
    value: groups.find((group) => group.muscleGroup === muscleGroup)?.sets ?? 0,
    color: colors[color],
  }));
}
