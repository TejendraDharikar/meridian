import type { Activity, ActivityDaySummary } from "@/features/activities/types";
import type { Category } from "@/features/categories/types";

export const TEST_DAY = "2026-11-28";

export const EXERCISE: Category = {
  id: "0194f0c2-0000-7000-8000-0000000000c1",
  kind: "ACTIVITY",
  name: "Exercise",
  color: "#0E7C86",
  createdAt: "2026-11-28T00:00:00.000Z",
  updatedAt: "2026-11-28T00:00:00.000Z",
};

let nextActivityNumber = 1;

export function makeActivity(overrides: Partial<Activity> = {}): Activity {
  const id = `0194f0c2-0000-7000-8000-${String(nextActivityNumber++).padStart(12, "0")}`;
  return {
    id,
    date: TEST_DAY,
    title: "Morning run",
    categoryId: null,
    minutes: 30,
    isDone: false,
    doneAt: null,
    routineId: null,
    createdAt: "2026-11-28T02:00:00.000Z",
    updatedAt: "2026-11-28T02:00:00.000Z",
    ...overrides,
  };
}

/** The summary the API would return for these activities. */
export function summaryOf(date: string, activities: Activity[]): ActivityDaySummary {
  const done = activities.filter((activity) => activity.isDone);
  const sum = (rows: Activity[]) => rows.reduce((total, row) => total + row.minutes, 0);
  return {
    date,
    totalCount: activities.length,
    doneCount: done.length,
    minutesLogged: sum(done),
    minutesPlanned: sum(activities),
  };
}
