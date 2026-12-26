import { describe, expect, it } from "vitest";
import type { DatedSet, SetNumbers } from "../../../src/repositories/workout.repository.js";
import {
  buildExerciseProgress,
  estimateOneRepMaxGrams,
  PROGRESS_POINT_COUNT,
} from "../../../src/services/exercise-progress.js";
import { cardioSet, repsSet } from "../../support/gym-sets.js";

function on(date: string, ...sets: SetNumbers[]): DatedSet[] {
  return sets.map((set) => ({ workoutId: `workout-${date}`, date, ...set }));
}

describe("estimateOneRepMaxGrams", () => {
  it("uses the Epley formula, and the weight itself for a single", () => {
    expect(estimateOneRepMaxGrams(repsSet(10, 60))).toBe(80_000);
    expect(estimateOneRepMaxGrams(repsSet(1, 100))).toBe(100_000);
  });

  it("says nothing for long sets, sets without weight and cardio", () => {
    expect(estimateOneRepMaxGrams(repsSet(13, 40))).toBeNull();
    expect(estimateOneRepMaxGrams(repsSet(10))).toBeNull();
    expect(estimateOneRepMaxGrams(repsSet(10, 0))).toBeNull();
    expect(estimateOneRepMaxGrams(cardioSet(10))).toBeNull();
  });
});

describe("buildExerciseProgress", () => {
  it("is empty for an exercise never done", () => {
    expect(buildExerciseProgress("bench", [])).toEqual({
      exerciseId: "bench",
      lastWorkout: null,
      records: {
        heaviestWeightGrams: null,
        bestOneRepMaxGrams: null,
        mostReps: null,
        longestSeconds: null,
        farthestMeters: null,
      },
      points: [],
    });
  });

  it("gives last time's sets, the records over every workout and a point per workout", () => {
    const progress = buildExerciseProgress("bench", [
      ...on("2026-11-20", repsSet(5, 80), repsSet(5, 70)),
      ...on("2026-11-27", repsSet(12, 60)),
    ]);

    expect(progress.lastWorkout).toEqual({ date: "2026-11-27", sets: [repsSet(12, 60)] });
    expect(progress.records).toMatchObject({
      heaviestWeightGrams: 80_000,
      bestOneRepMaxGrams: 93_333,
      mostReps: 12,
    });
    expect(progress.points).toMatchObject([
      { date: "2026-11-20", topWeightGrams: 80_000, volumeGrams: 750_000, totalReps: 10 },
      { date: "2026-11-27", topWeightGrams: 60_000, volumeGrams: 720_000, totalReps: 12 },
    ]);
  });

  it("adds up cardio, and keeps only the latest workouts as points", () => {
    const days = Array.from(
      { length: PROGRESS_POINT_COUNT + 1 },
      (_, index) => `2026-10-${String(index + 1).padStart(2, "0")}`,
    );
    const progress = buildExerciseProgress(
      "run",
      days.flatMap((day) => on(day, cardioSet(10, 2_000), cardioSet(5))),
    );

    expect(progress.points).toHaveLength(PROGRESS_POINT_COUNT);
    expect(progress.points[0]).toMatchObject({
      date: "2026-10-02",
      totalSeconds: 900,
      totalMeters: 2_000,
    });
    expect(progress.records).toMatchObject({ longestSeconds: 600, farthestMeters: 2_000 });
  });
});
