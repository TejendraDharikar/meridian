// Copied from apps/web/src/features/gym/exercise-plan.ts. Keep the two the same; share them on a third copy.

import type { Exercise, ExerciseKind, TemplateExercise, WorkoutTemplate } from "./types";
import {
  formatClock,
  formatPlan,
  hasPlan,
  MAX_SETS_PER_EXERCISE,
  parseClock,
  parseReps,
} from "./units";

export const DEFAULT_SET_COUNT = 3;

export type ExerciseTargets = Pick<Exercise, "targetSets" | "targetReps" | "targetSeconds">;

/** The usual sets, reps and time as they are typed. Blank is not planned. */
export interface PlanFields {
  sets: string;
  reps: string;
  time: string;
}

export function toPlanFields(targets?: ExerciseTargets): PlanFields {
  const { targetSets = null, targetReps = null, targetSeconds = null } = targets ?? {};
  return {
    sets: targetSets === null ? "" : String(targetSets),
    reps: targetReps === null ? "" : String(targetReps),
    time: targetSeconds === null ? "" : formatClock(targetSeconds),
  };
}

function parseSetCount(text: string): number | null {
  const sets = parseReps(text);
  return sets !== null && sets <= MAX_SETS_PER_EXERCISE ? sets : null;
}

const isWrong = (text: string, parsed: number | null) => text.trim() !== "" && parsed === null;

/**
 * The typed plan, or which fields are wrong. Reps or time without sets means the usual three, and
 * cardio has no reps.
 */
export function parsePlanFields(
  { sets, reps, time }: PlanFields,
  kind: ExerciseKind,
):
  | { ok: true; targets: ExerciseTargets }
  | { ok: false; wrong: Partial<Record<keyof PlanFields, string>> } {
  const targetReps = kind === "CARDIO" ? null : parseReps(reps);
  const targetSeconds = parseClock(time);
  const typedSets = parseSetCount(sets);
  const wrong = {
    ...(isWrong(sets, typedSets) ? { sets: "Enter 1 to 50" } : {}),
    ...(kind !== "CARDIO" && isWrong(reps, targetReps) ? { reps: "Enter 1 to 1000" } : {}),
    ...(isWrong(time, targetSeconds) ? { time: "Enter a time like 45 or 1:30" } : {}),
  };
  if (Object.keys(wrong).length > 0) return { ok: false, wrong };
  const isPlanned = targetReps !== null || targetSeconds !== null;
  const targetSets = typedSets ?? (isPlanned ? DEFAULT_SET_COUNT : null);
  return { ok: true, targets: { targetSets, targetReps, targetSeconds } };
}

/** What adding this exercise starts with: its usual plan, or three sets (ADR 0041). */
export function usualPlan(exercise: Exercise): Required<TemplateExercise> {
  const { id, targetSets, targetReps, targetSeconds } = exercise;
  return {
    exerciseId: id,
    setCount: targetSets ?? DEFAULT_SET_COUNT,
    targetReps,
    targetSeconds,
  };
}

/** "3 × 10", or null when the exercise has no usual plan. */
export function describeUsualPlan(exercise: Exercise): string | null {
  const isPlanned = exercise.targetSets !== null || hasPlan(exercise);
  return isPlanned ? formatPlan(usualPlan(exercise), exercise.kind) : null;
}

/** The template with the usual reps and time where it only says how many sets. */
export function withUsualPlans(
  template: WorkoutTemplate,
  exerciseById: ReadonlyMap<string, Exercise>,
): WorkoutTemplate {
  const exercises = template.exercises.map((planned) => {
    const exercise = exerciseById.get(planned.exerciseId);
    if (!exercise || hasPlan(planned)) return planned;
    return { ...usualPlan(exercise), setCount: planned.setCount };
  });
  return { ...template, exercises };
}
