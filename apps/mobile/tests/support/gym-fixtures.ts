// Copied from apps/web/tests/support/gym-fixtures.ts.

import type { Exercise, Workout, WorkoutSet, WorkoutTemplate } from "@/features/gym/types";

let nextNumber = 1;

const TIMESTAMPS = {
  createdAt: "2026-11-01T00:00:00.000Z",
  updatedAt: "2026-11-01T00:00:00.000Z",
};

function nextId(): string {
  return `0194f0c2-0000-7000-9000-${String(nextNumber++).padStart(12, "0")}`;
}

export function makeExercise(overrides: Partial<Exercise> = {}): Exercise {
  return {
    id: nextId(),
    name: "Bench press",
    kind: "STRENGTH",
    muscleGroup: "CHEST",
    targetSets: null,
    targetReps: null,
    targetSeconds: null,
    ...TIMESTAMPS,
    ...overrides,
  };
}

const EMPTY_SET: WorkoutSet = {
  reps: null,
  weightGrams: null,
  durationSeconds: null,
  distanceMeters: null,
};

export function strengthSet(reps: number, weightGrams: number): WorkoutSet {
  return { ...EMPTY_SET, reps, weightGrams };
}

export function cardioSet(
  durationSeconds: number,
  distanceMeters: number | null = null,
): WorkoutSet {
  return { ...EMPTY_SET, durationSeconds, distanceMeters };
}

export function makeWorkout(overrides: Partial<Workout> = {}): Workout {
  return {
    id: nextId(),
    date: "2026-11-27",
    name: "Push day",
    minutes: 45,
    notes: null,
    volumeGrams: 0,
    exercises: [],
    ...TIMESTAMPS,
    ...overrides,
  };
}

export function makeTemplate(overrides: Partial<WorkoutTemplate> = {}): WorkoutTemplate {
  return { id: nextId(), name: "Push day", exercises: [], ...TIMESTAMPS, ...overrides };
}
