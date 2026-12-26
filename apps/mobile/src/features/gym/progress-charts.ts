// Copied from apps/web/src/features/gym/progress-charts.ts. Keep the two the same; share them on a third copy.

import type { Bar } from "@/components/bar-chart";
import { addDays, formatDayMonth, formatShortDate } from "@/lib/dates";
import type { Exercise, ExerciseProgressPoint, GymTrend } from "./types";
import {
  formatDistance,
  formatSeconds,
  formatWeight,
  GRAMS_PER_KILOGRAM,
  METERS_PER_KILOMETER,
  SECONDS_PER_MINUTE,
} from "./units";

const LAST_DAY_OF_WEEK = 6;

type GymWeek = GymTrend["weeks"][number];

/** One bar per week, named by its dates. */
export function weekBars(weeks: readonly GymWeek[], valueOf: (week: GymWeek) => number): Bar[] {
  return weeks.map((week) => ({
    key: week.weekStart,
    label: formatDayMonth(week.weekStart),
    name: `${formatDayMonth(week.weekStart)} – ${formatDayMonth(addDays(week.weekStart, LAST_DAY_OF_WEEK))}`,
    value: valueOf(week),
  }));
}

export interface ExerciseMeasure {
  title: string;
  valueOf: (point: ExerciseProgressPoint) => number;
  format: (value: number) => string;
  /** Gridlines fall on round numbers of this many values. */
  tickUnit: number;
}

/** The number that shows progress best for an exercise, given what was logged for it. */
export function measureFor(
  exercise: Exercise,
  points: readonly ExerciseProgressPoint[],
): ExerciseMeasure {
  if (exercise.kind === "STRENGTH") {
    return {
      title: "Heaviest set per workout",
      valueOf: (point) => point.topWeightGrams,
      format: formatWeight,
      tickUnit: GRAMS_PER_KILOGRAM,
    };
  }
  if (exercise.kind === "BODYWEIGHT") {
    return {
      title: "Reps per workout",
      valueOf: (point) => point.totalReps,
      format: (reps) => `${String(reps)} reps`,
      tickUnit: 1,
    };
  }
  // Distance is optional, so fall back to time when none was ever logged.
  return points.some((point) => point.totalMeters > 0)
    ? {
        title: "Distance per workout",
        valueOf: (point) => point.totalMeters,
        format: formatDistance,
        tickUnit: METERS_PER_KILOMETER,
      }
    : {
        title: "Time per workout",
        valueOf: (point) => point.totalSeconds,
        format: formatSeconds,
        tickUnit: SECONDS_PER_MINUTE,
      };
}

export function workoutBars(
  points: readonly ExerciseProgressPoint[],
  { valueOf }: ExerciseMeasure,
): Bar[] {
  return points.map((point) => ({
    key: point.workoutId,
    label: formatDayMonth(point.date),
    name: formatShortDate(point.date),
    value: valueOf(point),
  }));
}
