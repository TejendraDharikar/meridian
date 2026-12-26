import type { CalendarDate } from "../lib/calendar-date.js";
import type { DatedSet, SetNumbers } from "../repositories/workout.repository.js";

/** How many of the latest workouts the progress chart shows. Matches the contract's maxItems. */
export const PROGRESS_POINT_COUNT = 20;
/** The Epley formula: weight × (1 + reps / 30). Unreliable for long sets, so those are left out. */
const EPLEY_DIVISOR = 30;
const MAX_REPS_FOR_ESTIMATE = 12;

export interface ExerciseRecords {
  heaviestWeightGrams: number | null;
  bestOneRepMaxGrams: number | null;
  mostReps: number | null;
  longestSeconds: number | null;
  farthestMeters: number | null;
}

export interface ExerciseProgressPoint {
  workoutId: string;
  date: CalendarDate;
  topWeightGrams: number;
  volumeGrams: number;
  totalReps: number;
  totalSeconds: number;
  totalMeters: number;
}

export interface ExerciseProgress {
  exerciseId: string;
  lastWorkout: { date: CalendarDate; sets: SetNumbers[] } | null;
  records: ExerciseRecords;
  /** Oldest first. */
  points: ExerciseProgressPoint[];
}

/** Reps times weight for one set; zero for sets without a weight. */
export function setVolumeGrams(set: Pick<SetNumbers, "reps" | "weightGrams">): number {
  return (set.reps ?? 0) * (set.weightGrams ?? 0);
}

export function totalVolumeGrams(sets: readonly SetNumbers[]): number {
  return sets.reduce((sum, set) => sum + setVolumeGrams(set), 0);
}

/** The most this set suggests could be lifted once, or null when it says too little. */
export function estimateOneRepMaxGrams({ reps, weightGrams }: SetNumbers): number | null {
  if (reps === null || !weightGrams || reps > MAX_REPS_FOR_ESTIMATE) return null;
  if (reps === 1) return weightGrams;
  return Math.round((weightGrams * (EPLEY_DIVISOR + reps)) / EPLEY_DIVISOR);
}

function highest(values: readonly (number | null)[]): number | null {
  const present = values.filter((value) => value !== null);
  return present.length === 0 ? null : Math.max(...present);
}

function recordsOf(sets: readonly SetNumbers[]): ExerciseRecords {
  return {
    heaviestWeightGrams: highest(sets.map((set) => set.weightGrams)),
    bestOneRepMaxGrams: highest(sets.map(estimateOneRepMaxGrams)),
    mostReps: highest(sets.map((set) => set.reps)),
    longestSeconds: highest(sets.map((set) => set.durationSeconds)),
    farthestMeters: highest(sets.map((set) => set.distanceMeters)),
  };
}

function sumOf(sets: readonly SetNumbers[], key: keyof SetNumbers): number {
  return sets.reduce((sum, set) => sum + (set[key] ?? 0), 0);
}

interface WorkoutSets {
  workoutId: string;
  date: CalendarDate;
  sets: SetNumbers[];
}

/** Splits sets, which arrive oldest workout first, into one group per workout. */
function groupByWorkout(rows: readonly DatedSet[]): WorkoutSets[] {
  const groups = new Map<string, WorkoutSets>();
  for (const { workoutId, date, ...numbers } of rows) {
    const group = groups.get(workoutId) ?? { workoutId, date, sets: [] };
    group.sets.push(numbers);
    groups.set(workoutId, group);
  }
  return [...groups.values()];
}

function toPoint({ workoutId, date, sets }: WorkoutSets): ExerciseProgressPoint {
  return {
    workoutId,
    date,
    topWeightGrams: highest(sets.map((set) => set.weightGrams)) ?? 0,
    volumeGrams: totalVolumeGrams(sets),
    totalReps: sumOf(sets, "reps"),
    totalSeconds: sumOf(sets, "durationSeconds"),
    totalMeters: sumOf(sets, "distanceMeters"),
  };
}

/** Last time, records and trend for one exercise, from all its sets (oldest workout first). */
export function buildExerciseProgress(
  exerciseId: string,
  rows: readonly DatedSet[],
): ExerciseProgress {
  const workouts = groupByWorkout(rows);
  const last = workouts.at(-1);
  return {
    exerciseId,
    lastWorkout: last ? { date: last.date, sets: last.sets } : null,
    records: recordsOf(workouts.flatMap((workout) => workout.sets)),
    points: workouts.slice(-PROGRESS_POINT_COUNT).map(toPoint),
  };
}
