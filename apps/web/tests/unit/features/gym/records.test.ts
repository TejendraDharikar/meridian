import { describe, expect, it } from "vitest";
import { findNewRecords, recordBeatenBy } from "@/features/gym/records";
import type { ExerciseRecords, WorkoutDetails } from "@/features/gym/types";
import { cardioSet, makeExercise, strengthSet } from "@tests/support/gym-fixtures";

const NO_RECORDS: ExerciseRecords = {
  heaviestWeightGrams: null,
  bestOneRepMaxGrams: null,
  mostReps: null,
  longestSeconds: null,
  farthestMeters: null,
};
const bench = makeExercise();
const exerciseById = new Map([[bench.id, bench]]);

function benchWorkout(sets: WorkoutDetails["exercises"][number]["sets"]): WorkoutDetails {
  return {
    date: "2026-11-28",
    name: "Push day",
    minutes: 30,
    notes: null,
    exercises: [{ exerciseId: bench.id, sets }],
  };
}

describe("recordBeatenBy", () => {
  const records = { ...NO_RECORDS, heaviestWeightGrams: 60_000, mostReps: 10 };

  it("celebrates a heavier weight, not an equal one or more reps", () => {
    expect(recordBeatenBy(strengthSet(5, 62_500), "STRENGTH", records)).toBe("62.5 kg");
    expect(recordBeatenBy(strengthSet(12, 60_000), "STRENGTH", records)).toBeNull();
  });

  it("does not call a first try a record", () => {
    expect(recordBeatenBy(strengthSet(5, 62_500), "STRENGTH", NO_RECORDS)).toBeNull();
    expect(recordBeatenBy(strengthSet(5, 62_500), "STRENGTH", undefined)).toBeNull();
  });

  it("counts reps for bodyweight, and distance before time for cardio", () => {
    expect(recordBeatenBy({ ...strengthSet(11, 0) }, "BODYWEIGHT", records)).toBe("11 reps");
    const runs = { ...NO_RECORDS, longestSeconds: 1200, farthestMeters: 4000 };
    expect(recordBeatenBy(cardioSet(1500, 5000), "CARDIO", runs)).toBe("5 km");
    expect(recordBeatenBy(cardioSet(1500, 3000), "CARDIO", runs)).toBe("25m");
  });
});

describe("findNewRecords", () => {
  const records = { ...NO_RECORDS, heaviestWeightGrams: 60_000, mostReps: 10 };

  it("reports the best set once per exercise", () => {
    const workout = benchWorkout([
      strengthSet(5, 62_500),
      strengthSet(3, 70_000),
      strengthSet(5, 65_000),
    ]);

    expect(findNewRecords(workout, exerciseById, () => records)).toEqual([
      { exerciseName: "Bench press", value: "70 kg" },
    ]);
  });

  it("reports nothing without a record or an earlier workout", () => {
    const workout = benchWorkout([strengthSet(5, 55_000)]);

    expect(findNewRecords(workout, exerciseById, () => records)).toEqual([]);
    expect(findNewRecords(workout, exerciseById, () => undefined)).toEqual([]);
  });
});
