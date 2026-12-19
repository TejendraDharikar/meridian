import { ValidationError } from "../errors/app-errors.js";

const GOAL_MAX_PATH = "/body/goalMax";

export interface MetricGoal {
  goalMin: number | null;
  goalMax: number | null;
}

/**
 * Rejects a goal whose lower bound is above its upper bound. The database CHECK would refuse it
 * too, but this reports it against the field the user can fix instead of failing with a 500.
 */
export function assertGoalInOrder({ goalMin, goalMax }: MetricGoal): void {
  if (goalMin !== null && goalMax !== null && goalMin > goalMax) {
    throw new ValidationError("The goal's lower value is above its upper value", [
      { path: GOAL_MAX_PATH, message: "Enter an upper value at or above the lower value" },
    ]);
  }
}
