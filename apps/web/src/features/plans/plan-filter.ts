import type { PlanStatus } from "./types";

/** Which plans the timeline shows: all of them, or one status. */
export type PlanFilter = "ALL" | PlanStatus;
