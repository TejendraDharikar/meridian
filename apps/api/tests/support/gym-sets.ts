import type { SetNumbers } from "../../src/repositories/workout.repository.js";

const EMPTY_SET: SetNumbers = {
  reps: null,
  weightGrams: null,
  durationSeconds: null,
  distanceMeters: null,
};

/** A set of `reps` at `kilograms`; leave the weight out for a plain bodyweight set. */
export function repsSet(reps: number, kilograms?: number): SetNumbers {
  return {
    ...EMPTY_SET,
    reps,
    weightGrams: kilograms === undefined ? null : Math.round(kilograms * 1000),
  };
}

export function cardioSet(minutes: number, meters?: number): SetNumbers {
  return { ...EMPTY_SET, durationSeconds: minutes * 60, distanceMeters: meters ?? null };
}
