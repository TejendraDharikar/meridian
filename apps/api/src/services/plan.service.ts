import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { decodeCursor, type Page, toPage } from "../lib/cursor.js";
import type {
  PlanChanges,
  PlanPosition,
  PlanRecord,
  PlanRepository,
} from "../repositories/plan.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { requireCalendarDate } from "./date-rules.js";
import { derivePlanStatus, type PlanStatus } from "./plan-status.js";
import { requireSessionUser } from "./session-user.js";
import { requireNonBlank } from "./text-rules.js";

const CURSOR_KEY_COUNT = 2;
const TITLE_PATH = "/body/title";
const TITLE_LABEL = "Title";
const START_PATH = "/body/startDate";
const END_PATH = "/body/endDate";

export interface PlanWithStatus extends PlanRecord {
  status: PlanStatus;
}

export interface PlanListInput {
  status?: PlanStatus | undefined;
  cursor?: string | undefined;
  limit: number;
}

export interface CreatePlanInput {
  title: string;
  description?: string | undefined;
  startDate: CalendarDate;
  endDate: CalendarDate;
}

export interface UpdatePlanInput {
  title?: string | undefined;
  /** Null removes the description; undefined leaves it unchanged. */
  description?: string | null | undefined;
  startDate?: CalendarDate | undefined;
  endDate?: CalendarDate | undefined;
  /** True marks the plan done (keeping the first completion time); false reopens it. */
  isCompleted?: boolean | undefined;
}

export interface PlanServiceDependencies {
  plans: PlanRepository;
  users: UserRepository;
  clock: Clock;
}

function decodePlanCursor(cursor: string | undefined): PlanPosition | undefined {
  if (cursor === undefined) return undefined;
  const [startDate = "", id = ""] = decodeCursor(cursor, CURSOR_KEY_COUNT);
  return { startDate: requireCalendarDate(startDate, "/query/cursor"), id };
}

/** A blank description is no description. */
function normalizeDescription(description: string | null | undefined): string | null {
  const trimmed = description?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function assertEndNotBeforeStart(startDate: CalendarDate, endDate: CalendarDate): void {
  if (endDate < startDate) {
    throw new ValidationError("A plan cannot end before it starts", [
      { path: END_PATH, message: "Choose an end date on or after the start date" },
    ]);
  }
}

function planNotFound(): NotFoundError {
  return new NotFoundError("Plan not found");
}

export class PlanService {
  constructor(private readonly deps: PlanServiceDependencies) {}

  /** One page of plans by start date, optionally only those with one status today. */
  async list(userId: string, input: PlanListInput): Promise<Page<PlanWithStatus>> {
    const today = await this.todayFor(userId);
    const rows = await this.deps.plans.list(userId, {
      status: input.status ? { value: input.status, today } : undefined,
      after: decodePlanCursor(input.cursor),
      take: input.limit + 1,
    });
    const page = toPage(rows, input.limit, (plan) => [plan.startDate, plan.id]);
    return { ...page, items: page.items.map((plan) => this.withStatus(plan, today)) };
  }

  async create(userId: string, input: CreatePlanInput): Promise<PlanWithStatus> {
    const title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    const startDate = requireCalendarDate(input.startDate, START_PATH);
    const endDate = requireCalendarDate(input.endDate, END_PATH);
    assertEndNotBeforeStart(startDate, endDate);
    const plan = await this.deps.plans.create(userId, {
      title,
      description: normalizeDescription(input.description),
      startDate,
      endDate,
    });
    return this.withStatus(plan, await this.todayFor(userId));
  }

  async update(userId: string, planId: string, input: UpdatePlanInput): Promise<PlanWithStatus> {
    const existing = await this.deps.plans.findById(userId, planId);
    if (!existing) throw planNotFound();
    const changes = this.buildChanges(existing, input);
    assertEndNotBeforeStart(
      changes.startDate ?? existing.startDate,
      changes.endDate ?? existing.endDate,
    );

    const updated = await this.deps.plans.update(userId, planId, changes);
    if (!updated) throw planNotFound();
    return this.withStatus(updated, await this.todayFor(userId));
  }

  async delete(userId: string, planId: string): Promise<void> {
    if (!(await this.deps.plans.delete(userId, planId))) throw planNotFound();
  }

  private buildChanges(existing: PlanRecord, input: UpdatePlanInput): PlanChanges {
    const changes: PlanChanges = {};
    if (input.title !== undefined) {
      changes.title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    }
    if (input.description !== undefined) {
      changes.description = normalizeDescription(input.description);
    }
    if (input.startDate !== undefined) {
      changes.startDate = requireCalendarDate(input.startDate, START_PATH);
    }
    if (input.endDate !== undefined) changes.endDate = requireCalendarDate(input.endDate, END_PATH);
    if (input.isCompleted === true && !existing.completedAt) {
      changes.completedAt = this.deps.clock.now();
    }
    if (input.isCompleted === false) changes.completedAt = null;
    return changes;
  }

  private withStatus(plan: PlanRecord, today: CalendarDate): PlanWithStatus {
    return { ...plan, status: derivePlanStatus(plan, today) };
  }

  /** "Today" in the user's own time zone decides which plans are overdue. */
  private async todayFor(userId: string): Promise<CalendarDate> {
    const user = await requireSessionUser(this.deps.users, userId);
    return todayInTimeZone(user.timeZone, this.deps.clock.now());
  }
}
