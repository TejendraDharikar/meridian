import { randomUUID } from "node:crypto";
import type {
  NewPlan,
  PlanChanges,
  PlanListQuery,
  PlanPosition,
  PlanRecord,
  PlanRepository,
} from "../../../src/repositories/plan.repository.js";
import { derivePlanStatus } from "../../../src/services/plan-status.js";

interface StoredPlan {
  userId: string;
  record: PlanRecord;
}

function compareByStartThenId(a: PlanPosition, b: PlanPosition): number {
  if (a.startDate !== b.startDate) return a.startDate < b.startDate ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export class InMemoryPlanRepository implements PlanRepository {
  readonly plans = new Map<string, StoredPlan>();

  list(userId: string, { status, after, take }: PlanListQuery): Promise<PlanRecord[]> {
    const rows = [...this.plans.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record)
      .filter((plan) => !status || derivePlanStatus(plan, status.today) === status.value)
      .filter((plan) => !after || compareByStartThenId(plan, after) > 0)
      .sort(compareByStartThenId)
      .slice(0, take);
    return Promise.resolve(rows);
  }

  findById(userId: string, planId: string): Promise<PlanRecord | null> {
    const stored = this.plans.get(planId);
    return Promise.resolve(stored?.userId === userId ? stored.record : null);
  }

  create(userId: string, plan: NewPlan): Promise<PlanRecord> {
    const now = new Date();
    const record = { id: randomUUID(), completedAt: null, createdAt: now, updatedAt: now, ...plan };
    this.plans.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  update(userId: string, planId: string, changes: PlanChanges): Promise<PlanRecord | null> {
    const stored = this.plans.get(planId);
    if (stored?.userId !== userId) return Promise.resolve(null);
    const record = { ...stored.record, ...changes, updatedAt: new Date() };
    this.plans.set(planId, { userId, record });
    return Promise.resolve(record);
  }

  delete(userId: string, planId: string): Promise<boolean> {
    if (this.plans.get(planId)?.userId !== userId) return Promise.resolve(false);
    this.plans.delete(planId);
    return Promise.resolve(true);
  }
}
