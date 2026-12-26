import type { Plan } from "@/features/plans/types";

let nextPlanNumber = 1;

export function makePlan(overrides: Partial<Plan> = {}): Plan {
  const number = nextPlanNumber++;
  return {
    id: `0194f0c2-0000-7000-8000-${String(number).padStart(12, "0")}`,
    title: `Plan ${String(number)}`,
    description: null,
    startDate: "2026-11-20",
    endDate: "2026-12-10",
    completedAt: null,
    status: "IN_PROGRESS",
    createdAt: "2026-11-01T00:00:00.000Z",
    updatedAt: "2026-11-01T00:00:00.000Z",
    ...overrides,
  };
}
