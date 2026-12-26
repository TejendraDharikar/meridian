import type { Choice } from "@/components/choice-group";
import type { ExerciseKind, MuscleGroup } from "./types";
import { EXERCISE_KIND_LABELS, MUSCLE_GROUP_LABELS } from "./units";

export { EXERCISE_KIND_LABELS, MUSCLE_GROUP_LABELS };

/** In the order they are offered. */
export const MUSCLE_GROUPS: readonly MuscleGroup[] = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "ARMS",
  "LEGS",
  "CORE",
  "FULL_BODY",
];
const EXERCISE_KINDS: readonly ExerciseKind[] = ["STRENGTH", "BODYWEIGHT", "CARDIO"];

export const MUSCLE_GROUP_CHOICES: readonly Choice<MuscleGroup>[] = MUSCLE_GROUPS.map((value) => ({
  value,
  label: MUSCLE_GROUP_LABELS[value],
}));
export const EXERCISE_KIND_CHOICES: readonly Choice<ExerciseKind>[] = EXERCISE_KINDS.map(
  (value) => ({ value, label: EXERCISE_KIND_LABELS[value] }),
);
