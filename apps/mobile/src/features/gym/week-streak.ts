import type { GymTrend } from "./types";

/** Weeks in a row with a workout, counting back from this one (or last week, if none yet). */
export function weekStreak(weeks: GymTrend["weeks"]): number {
  const newestFirst = [...weeks].reverse();
  const from = newestFirst[0]?.workouts === 0 ? 1 : 0;
  const firstGap = newestFirst.slice(from).findIndex((week) => week.workouts === 0);
  return firstGap === -1 ? newestFirst.length - from : firstGap;
}
