// Copied from apps/web/src/features/gym/records.ts. Keep the two the same; share them on a third copy.

import type { Exercise, ExerciseRecords, WorkoutDetails, WorkoutSet } from "./types";
import { formatDistance, formatSeconds, formatWeight } from "./units";

type RecordKey = Exclude<keyof ExerciseRecords, "bestOneRepMaxGrams">;

interface RecordCheck {
  key: RecordKey;
  valueOf: (set: WorkoutSet) => number | null;
  format: (value: number) => string;
}

const WEIGHT: RecordCheck = {
  key: "heaviestWeightGrams",
  valueOf: (set) => set.weightGrams,
  format: formatWeight,
};
const REPS: RecordCheck = {
  key: "mostReps",
  valueOf: (set) => set.reps,
  format: (reps) => `${String(reps)} reps`,
};
const TIME: RecordCheck = {
  key: "longestSeconds",
  valueOf: (set) => set.durationSeconds,
  format: formatSeconds,
};
const DISTANCE: RecordCheck = {
  key: "farthestMeters",
  valueOf: (set) => set.distanceMeters,
  format: formatDistance,
};

/** Most important first. More reps at a lighter weight is not a record worth celebrating. */
const CHECKS: Record<Exercise["kind"], readonly RecordCheck[]> = {
  STRENGTH: [WEIGHT],
  BODYWEIGHT: [REPS, WEIGHT],
  CARDIO: [DISTANCE, TIME],
};

/**
 * The record a set beats, in words, or null. There must be an earlier record to beat, so a first
 * try at an exercise is not a record.
 */
export function recordBeatenBy(
  set: WorkoutSet,
  kind: Exercise["kind"],
  records: ExerciseRecords | undefined,
): string | null {
  if (!records) return null;
  for (const { key, valueOf, format } of CHECKS[kind]) {
    const value = valueOf(set);
    const best = records[key];
    if (value !== null && best !== null && value > best) return format(value);
  }
  return null;
}

export interface NewRecord {
  exerciseName: string;
  value: string;
}

/** The records a workout beats, at most one per exercise: its best set. */
export function findNewRecords(
  workout: WorkoutDetails,
  exerciseById: ReadonlyMap<string, Exercise>,
  recordsOf: (exerciseId: string) => ExerciseRecords | undefined,
): NewRecord[] {
  return workout.exercises.flatMap(({ exerciseId, sets }) => {
    const exercise = exerciseById.get(exerciseId);
    if (!exercise) return [];
    let records = recordsOf(exerciseId);
    let best: string | null = null;
    for (const set of sets) {
      const beaten = recordBeatenBy(set, exercise.kind, records);
      if (beaten === null || !records) continue;
      best = beaten;
      // Later sets must beat this one too, so the best set is the one reported.
      records = {
        ...records,
        heaviestWeightGrams: higher(records.heaviestWeightGrams, set.weightGrams),
        mostReps: higher(records.mostReps, set.reps),
        longestSeconds: higher(records.longestSeconds, set.durationSeconds),
        farthestMeters: higher(records.farthestMeters, set.distanceMeters),
      };
    }
    return best === null ? [] : [{ exerciseName: exercise.name, value: best }];
  });
}

/** Keeps "no record yet" as it is, so a first value never counts as beating one. */
function higher(record: number | null, value: number | null): number | null {
  return record === null || value === null ? record : Math.max(record, value);
}
