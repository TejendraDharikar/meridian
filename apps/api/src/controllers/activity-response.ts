import type { Schemas } from "../http/contract-types.js";
import type { ActivityRecord } from "../repositories/activity.repository.js";

export function toActivityResponse(activity: ActivityRecord): Schemas["Activity"] {
  return {
    id: activity.id,
    date: activity.date,
    title: activity.title,
    categoryId: activity.categoryId,
    minutes: activity.minutes,
    isDone: activity.isDone,
    doneAt: activity.doneAt?.toISOString() ?? null,
    routineId: activity.routineId,
    createdAt: activity.createdAt.toISOString(),
    updatedAt: activity.updatedAt.toISOString(),
  };
}
