import type { Activity, ActivityDaySummary, ActivityPage } from "./types";

/** The day list as it will look once the server confirms the tick. */
export function tickInPage(page: ActivityPage, activityId: string, isDone: boolean): ActivityPage {
  return {
    ...page,
    items: page.items.map((activity) =>
      activity.id === activityId ? { ...activity, isDone } : activity,
    ),
  };
}

/** The day's progress once the tick lands; unchanged when the activity already had that state. */
export function tickInSummary(
  summary: ActivityDaySummary,
  activity: Activity,
  isDone: boolean,
): ActivityDaySummary {
  if (activity.isDone === isDone) return summary;
  const direction = isDone ? 1 : -1;
  return {
    ...summary,
    doneCount: summary.doneCount + direction,
    minutesLogged: summary.minutesLogged + direction * activity.minutes,
  };
}
