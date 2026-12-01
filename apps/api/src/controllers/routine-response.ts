import type { Schemas } from "../http/contract-types.js";
import type { RoutineRecord } from "../repositories/routine.repository.js";

export function toRoutineResponse(routine: RoutineRecord): Schemas["Routine"] {
  return {
    id: routine.id,
    title: routine.title,
    categoryId: routine.categoryId,
    minutes: routine.minutes,
    weekdays: routine.weekdays,
    isPaused: routine.pausedAt !== null,
    createdAt: routine.createdAt.toISOString(),
    updatedAt: routine.updatedAt.toISOString(),
  };
}
