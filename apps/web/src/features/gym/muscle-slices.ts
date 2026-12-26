import type { RingSlice } from "@/lib/ring-chart";
import type { GymTrend, MuscleGroup } from "./types";
import { MUSCLE_GROUP_LABELS } from "./units";

/**
 * Each muscle group keeps its colour whatever else was trained. The order is the one the colours
 * were checked in for colour-blind readers, so neighbours in the ring can be told apart.
 */
const MUSCLE_GROUP_COLORS: readonly (readonly [MuscleGroup, string])[] = [
  ["CHEST", "var(--color-muscle-chest)"],
  ["BACK", "var(--color-muscle-back)"],
  ["SHOULDERS", "var(--color-muscle-shoulders)"],
  ["ARMS", "var(--color-muscle-arms)"],
  ["LEGS", "var(--color-muscle-legs)"],
  ["CORE", "var(--color-muscle-core)"],
  ["FULL_BODY", "var(--color-muscle-full-body)"],
];

/** The sets each muscle group got, as slices of all sets. */
export function muscleGroupSlices(groups: GymTrend["muscleGroups"]): RingSlice[] {
  return MUSCLE_GROUP_COLORS.map(([muscleGroup, color]) => ({
    key: muscleGroup,
    label: MUSCLE_GROUP_LABELS[muscleGroup],
    value: groups.find((group) => group.muscleGroup === muscleGroup)?.sets ?? 0,
    color,
  }));
}
