import type { Schemas } from "../http/contract-types.js";
import type { PlanWithStatus } from "../services/plan.service.js";

export function toPlanResponse(plan: PlanWithStatus): Schemas["Plan"] {
  return {
    id: plan.id,
    title: plan.title,
    description: plan.description,
    startDate: plan.startDate,
    endDate: plan.endDate,
    completedAt: plan.completedAt?.toISOString() ?? null,
    status: plan.status,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
  };
}
