import type { PrismaClient } from "../db/prisma-client.js";
import { type CalendarDate, fromDateColumn, toDateColumn } from "../lib/calendar-date.js";
import type { PlanStatus } from "../services/plan-status.js";

export interface PlanRecord {
  id: string;
  title: string;
  description: string | null;
  startDate: CalendarDate;
  endDate: CalendarDate;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewPlan {
  title: string;
  description: string | null;
  startDate: CalendarDate;
  endDate: CalendarDate;
}

export interface PlanChanges extends Partial<NewPlan> {
  completedAt?: Date | null;
}

/** Position in the startDate-then-id order; the next page starts after it. */
export interface PlanPosition {
  startDate: CalendarDate;
  id: string;
}

export interface PlanListQuery {
  /** Only plans with this status on `today`. */
  status?: { value: PlanStatus; today: CalendarDate } | undefined;
  after?: PlanPosition | undefined;
  /** Rows to fetch; the service asks for one more than the page size. */
  take: number;
}

export interface PlanRepository {
  list(userId: string, query: PlanListQuery): Promise<PlanRecord[]>;
  findById(userId: string, planId: string): Promise<PlanRecord | null>;
  create(userId: string, plan: NewPlan): Promise<PlanRecord>;
  /** Returns null when the plan does not exist for this user. */
  update(userId: string, planId: string, changes: PlanChanges): Promise<PlanRecord | null>;
  /** Returns false when the plan does not exist for this user. */
  delete(userId: string, planId: string): Promise<boolean>;
}

const PLAN_FIELDS = {
  id: true,
  title: true,
  description: true,
  startDate: true,
  endDate: true,
  completedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface PlanRow extends Omit<PlanRecord, "startDate" | "endDate"> {
  startDate: Date;
  endDate: Date;
}

function toPlanRecord(row: PlanRow): PlanRecord {
  return { ...row, startDate: fromDateColumn(row.startDate), endDate: fromDateColumn(row.endDate) };
}

function toPlanData(changes: PlanChanges) {
  const { startDate, endDate, ...rest } = changes;
  return {
    ...rest,
    ...(startDate === undefined ? {} : { startDate: toDateColumn(startDate) }),
    ...(endDate === undefined ? {} : { endDate: toDateColumn(endDate) }),
  };
}

/** SQL form of `derivePlanStatus`; keep the two in step. */
function planStatusWhere(status: PlanStatus, today: CalendarDate) {
  const day = toDateColumn(today);
  switch (status) {
    case "DONE":
      return { completedAt: { not: null } };
    case "UPCOMING":
      return { completedAt: null, startDate: { gt: day } };
    case "OVERDUE":
      return { completedAt: null, endDate: { lt: day } };
    case "IN_PROGRESS":
      return { completedAt: null, startDate: { lte: day }, endDate: { gte: day } };
  }
}

function afterWhere(after: PlanPosition | undefined) {
  if (!after) return {};
  const startDate = toDateColumn(after.startDate);
  return { OR: [{ startDate: { gt: startDate } }, { startDate, id: { gt: after.id } }] };
}

export class PrismaPlanRepository implements PlanRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, { status, after, take }: PlanListQuery): Promise<PlanRecord[]> {
    const rows = await this.prisma.plan.findMany({
      where: {
        userId,
        // AND keeps the status and cursor conditions from overwriting each other's keys.
        AND: [status ? planStatusWhere(status.value, status.today) : {}, afterWhere(after)],
      },
      orderBy: [{ startDate: "asc" }, { id: "asc" }],
      take,
      select: PLAN_FIELDS,
    });
    return rows.map(toPlanRecord);
  }

  async findById(userId: string, planId: string): Promise<PlanRecord | null> {
    const row = await this.prisma.plan.findFirst({
      where: { id: planId, userId },
      select: PLAN_FIELDS,
    });
    return row ? toPlanRecord(row) : null;
  }

  async create(userId: string, plan: NewPlan): Promise<PlanRecord> {
    const row = await this.prisma.plan.create({
      data: {
        ...plan,
        userId,
        startDate: toDateColumn(plan.startDate),
        endDate: toDateColumn(plan.endDate),
      },
      select: PLAN_FIELDS,
    });
    return toPlanRecord(row);
  }

  async update(userId: string, planId: string, changes: PlanChanges): Promise<PlanRecord | null> {
    const { count } = await this.prisma.plan.updateMany({
      where: { id: planId, userId },
      data: toPlanData(changes),
    });
    return count === 0 ? null : this.findById(userId, planId);
  }

  async delete(userId: string, planId: string): Promise<boolean> {
    const { count } = await this.prisma.plan.deleteMany({ where: { id: planId, userId } });
    return count > 0;
  }
}
