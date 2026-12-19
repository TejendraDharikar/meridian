import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { decodeCursor, type Page, toPage } from "../lib/cursor.js";
import type {
  MetricChanges,
  MetricEntryRecord,
  MetricPosition,
  MetricRecord,
  MetricRepository,
} from "../repositories/metric.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { requireCalendarDate } from "./date-rules.js";
import { assertGoalInOrder } from "./metric-goal-rules.js";
import { requireSessionUser } from "./session-user.js";
import { requireNonBlank } from "./text-rules.js";

const METRIC_CURSOR_KEY_COUNT = 2;
const ENTRY_CURSOR_KEY_COUNT = 1;
const CURSOR_PATH = "/query/cursor";
const NAME_PATH = "/body/name";
const NAME_LABEL = "Name";
const FROM_PATH = "/query/from";
const TO_PATH = "/query/to";
const DATE_PATH = "/path/date";

export interface PageInput {
  cursor?: string | undefined;
  limit: number;
}

export interface CreateMetricInput {
  name: string;
  unit?: string | undefined;
  goalMin?: number | null | undefined;
  goalMax?: number | null | undefined;
}

export interface UpdateMetricInput {
  name?: string | undefined;
  /** Null removes the unit; undefined leaves it unchanged. */
  unit?: string | null | undefined;
  /** Null removes this side of the goal; undefined leaves it unchanged. */
  goalMin?: number | null | undefined;
  goalMax?: number | null | undefined;
}

export interface MetricEntryListInput extends PageInput {
  from?: CalendarDate | undefined;
  to?: CalendarDate | undefined;
}

export interface MetricServiceDependencies {
  metrics: MetricRepository;
  users: UserRepository;
  clock: Clock;
}

function decodeMetricCursor(cursor: string | undefined): MetricPosition | undefined {
  if (cursor === undefined) return undefined;
  const [name = "", id = ""] = decodeCursor(cursor, METRIC_CURSOR_KEY_COUNT);
  return { name, id };
}

function decodeEntryCursor(cursor: string | undefined): CalendarDate | undefined {
  if (cursor === undefined) return undefined;
  const [date = ""] = decodeCursor(cursor, ENTRY_CURSOR_KEY_COUNT);
  return requireCalendarDate(date, CURSOR_PATH);
}

/** A blank unit is no unit. */
function normalizeUnit(unit: string | null | undefined): string | null {
  const trimmed = unit?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function readOptionalDate(value: string | undefined, path: string): CalendarDate | undefined {
  return value === undefined ? undefined : requireCalendarDate(value, path);
}

function assertFromNotAfterTo(from: CalendarDate | undefined, to: CalendarDate | undefined): void {
  if (from !== undefined && to !== undefined && from > to) {
    throw new ValidationError("The range starts after it ends", [
      { path: TO_PATH, message: "Choose a last day on or after the first day" },
    ]);
  }
}

function metricNotFound(): NotFoundError {
  return new NotFoundError("Metric not found");
}

export class MetricService {
  constructor(private readonly deps: MetricServiceDependencies) {}

  /** One page of the user's metrics, sorted by name. */
  async list(userId: string, input: PageInput): Promise<Page<MetricRecord>> {
    const rows = await this.deps.metrics.list(userId, {
      after: decodeMetricCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (metric) => [metric.name, metric.id]);
  }

  async create(userId: string, input: CreateMetricInput): Promise<MetricRecord> {
    const goal = { goalMin: input.goalMin ?? null, goalMax: input.goalMax ?? null };
    assertGoalInOrder(goal);
    return this.deps.metrics.create(userId, {
      name: requireNonBlank(input.name, NAME_PATH, NAME_LABEL),
      unit: normalizeUnit(input.unit),
      ...goal,
    });
  }

  async update(userId: string, metricId: string, input: UpdateMetricInput): Promise<MetricRecord> {
    const changes: MetricChanges = {};
    if (input.name !== undefined) changes.name = requireNonBlank(input.name, NAME_PATH, NAME_LABEL);
    if (input.unit !== undefined) changes.unit = normalizeUnit(input.unit);
    if (input.goalMin !== undefined) changes.goalMin = input.goalMin;
    if (input.goalMax !== undefined) changes.goalMax = input.goalMax;
    if (input.goalMin !== undefined || input.goalMax !== undefined) {
      await this.assertUpdatedGoalInOrder(userId, metricId, changes);
    }
    const updated = await this.deps.metrics.update(userId, metricId, changes);
    if (!updated) throw metricNotFound();
    return updated;
  }

  /** Deletes the metric and every entry recorded for it. */
  async delete(userId: string, metricId: string): Promise<void> {
    if (!(await this.deps.metrics.delete(userId, metricId))) throw metricNotFound();
  }

  /** One page of a metric's entries, oldest first, optionally limited to a range of days. */
  async listEntries(
    userId: string,
    metricId: string,
    input: MetricEntryListInput,
  ): Promise<Page<MetricEntryRecord>> {
    const from = readOptionalDate(input.from, FROM_PATH);
    const to = readOptionalDate(input.to, TO_PATH);
    assertFromNotAfterTo(from, to);
    await this.requireMetric(userId, metricId);
    const rows = await this.deps.metrics.listEntries(userId, metricId, {
      from,
      to,
      afterDate: decodeEntryCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (entry) => [entry.date]);
  }

  /** Sets the value for one day. Days after the user's today are rejected. */
  async upsertEntry(
    userId: string,
    metricId: string,
    date: CalendarDate,
    value: number,
  ): Promise<MetricEntryRecord> {
    const day = requireCalendarDate(date, DATE_PATH);
    await this.assertNotInFuture(userId, day);
    await this.requireMetric(userId, metricId);
    return this.deps.metrics.upsertEntry(userId, metricId, day, value);
  }

  async deleteEntry(userId: string, metricId: string, date: CalendarDate): Promise<void> {
    const day = requireCalendarDate(date, DATE_PATH);
    await this.requireMetric(userId, metricId);
    if (!(await this.deps.metrics.deleteEntry(userId, metricId, day))) {
      throw new NotFoundError("No entry for that day");
    }
  }

  /** Only one side of the goal may change, so the other comes from the saved metric. */
  private async assertUpdatedGoalInOrder(
    userId: string,
    metricId: string,
    changes: MetricChanges,
  ): Promise<void> {
    const saved = await this.deps.metrics.findById(userId, metricId);
    if (!saved) throw metricNotFound();
    assertGoalInOrder({
      goalMin: changes.goalMin === undefined ? saved.goalMin : changes.goalMin,
      goalMax: changes.goalMax === undefined ? saved.goalMax : changes.goalMax,
    });
  }

  private async requireMetric(userId: string, metricId: string): Promise<void> {
    if (!(await this.deps.metrics.findById(userId, metricId))) throw metricNotFound();
  }

  /** A day that has not happened yet in the user's time zone cannot have a value. */
  private async assertNotInFuture(userId: string, day: CalendarDate): Promise<void> {
    const user = await requireSessionUser(this.deps.users, userId);
    const today = todayInTimeZone(user.timeZone, this.deps.clock.now());
    if (day > today) {
      throw new ValidationError("That day has not happened yet", [
        { path: DATE_PATH, message: "Choose today or an earlier day" },
      ]);
    }
  }
}
