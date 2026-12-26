import { type FieldError, ValidationError } from "../errors/app-errors.js";
import type { ExerciseKind, ExerciseRecord } from "../repositories/exercise.repository.js";
import type { PlannedExercise } from "../repositories/workout-template.repository.js";
import type { SetNumbers, WorkoutExercise } from "../repositories/workout.repository.js";

interface SetRule {
  required: keyof SetNumbers;
  allowed: readonly (keyof SetNumbers)[];
}

/** Which numbers a set of each kind must and may have (ADR 0030). */
const SET_RULES: Record<ExerciseKind, SetRule> = {
  STRENGTH: { required: "reps", allowed: ["reps", "weightGrams", "durationSeconds"] },
  BODYWEIGHT: { required: "reps", allowed: ["reps", "weightGrams", "durationSeconds"] },
  CARDIO: { required: "durationSeconds", allowed: ["durationSeconds", "distanceMeters"] },
};
const SET_FIELDS: readonly (keyof SetNumbers)[] = [
  "reps",
  "weightGrams",
  "durationSeconds",
  "distanceMeters",
];
const EXERCISES_PATH = "/body/exercises";

function setErrors(set: SetNumbers, kind: ExerciseKind, path: string): FieldError[] {
  const { required, allowed } = SET_RULES[kind];
  const errors: FieldError[] = [];
  if (set[required] === null) errors.push({ path: `${path}/${required}`, message: "Required" });
  if (kind === "STRENGTH" && set.weightGrams === null) {
    errors.push({ path: `${path}/weightGrams`, message: "Required" });
  }
  for (const field of SET_FIELDS) {
    if (set[field] !== null && !allowed.includes(field)) {
      errors.push({ path: `${path}/${field}`, message: "Not used by this kind of exercise" });
    }
  }
  return errors;
}

/**
 * Checks that each listed exercise is one of the user's and appears once. Shared by workouts and
 * templates.
 */
export function assertKnownExercisesOnce(
  listed: readonly { exerciseId: string }[],
  exercises: readonly ExerciseRecord[],
): void {
  const known = new Set(exercises.map((exercise) => exercise.id));
  const seen = new Set<string>();
  const errors: FieldError[] = [];
  listed.forEach(({ exerciseId }, index) => {
    const path = `${EXERCISES_PATH}/${String(index)}/exerciseId`;
    if (!known.has(exerciseId)) errors.push({ path, message: "Not one of your exercises" });
    else if (seen.has(exerciseId)) errors.push({ path, message: "Listed more than once" });
    seen.add(exerciseId);
  });
  if (errors.length > 0) throw new ValidationError("Check the exercises", errors);
}

/** Cardio is planned by time alone, because its sets have no reps. */
export function assertTargetsMatchKinds(
  listed: readonly PlannedExercise[],
  exercises: readonly ExerciseRecord[],
): void {
  const cardioIds = new Set(
    exercises.filter(({ kind }) => kind === "CARDIO").map((exercise) => exercise.id),
  );
  const errors = listed.flatMap(({ exerciseId, targetReps }, index) =>
    targetReps && cardioIds.has(exerciseId)
      ? [
          {
            path: `${EXERCISES_PATH}/${String(index)}/targetReps`,
            message: "Not used by this kind of exercise",
          },
        ]
      : [],
  );
  if (errors.length > 0) throw new ValidationError("Check the planned sets", errors);
}

/** Checks that every set has the numbers its exercise's kind needs, and no others. */
export function assertSetsMatchKinds(
  listed: readonly WorkoutExercise[],
  exercises: readonly ExerciseRecord[],
): void {
  const kindById = new Map(exercises.map((exercise) => [exercise.id, exercise.kind]));
  const errors = listed.flatMap(({ exerciseId, sets }, index) => {
    const kind = kindById.get(exerciseId);
    if (!kind) return [];
    return sets.flatMap((set, setIndex) =>
      setErrors(set, kind, `${EXERCISES_PATH}/${String(index)}/sets/${String(setIndex)}`),
    );
  });
  if (errors.length > 0) throw new ValidationError("Check the sets", errors);
}
