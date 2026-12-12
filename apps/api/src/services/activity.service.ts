import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import type { CalendarDate } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { decodeCursor, invalidCursorError, type Page, toPage } from "../lib/cursor.js";
import type {
  ActivityChanges,
  ActivityDayTotals,
  ActivityPosition,
  ActivityRecord,
  ActivityRepository,
  NewActivity,
} from "../repositories/activity.repository.js";
import type { CategoryRepository } from "../repositories/category.repository.js";
import { assertCategoryOfKind } from "./category-rules.js";
import { createOnce, type CreateResult } from "./create-once.js";
import { requireCalendarDate } from "./date-rules.js";
import { requireNonBlank } from "./text-rules.js";

const CURSOR_KEY_COUNT = 2;
const TITLE_PATH = "/body/title";
const TITLE_LABEL = "Title";
const BODY_DATE_PATH = "/body/date";
const QUERY_DATE_PATH = "/query/date";
const DEFAULT_MINUTES = 0;

export interface ActivityListInput {
  date: CalendarDate;
  cursor?: string | undefined;
  limit: number;
}

export interface CreateActivityInput {
  /** A device-made UUID v7, so a retried save is not saved twice (ADR 0025). */
  id?: string | undefined;
  date: CalendarDate;
  title: string;
  categoryId?: string | undefined;
  minutes?: number | undefined;
  isDone?: boolean | undefined;
}

export interface UpdateActivityInput {
  date?: CalendarDate | undefined;
  title?: string | undefined;
  /** Null removes the category; undefined leaves it unchanged. */
  categoryId?: string | null | undefined;
  minutes?: number | undefined;
  isDone?: boolean | undefined;
}

export interface ActivityDaySummary extends ActivityDayTotals {
  date: CalendarDate;
}

export interface ActivityServiceDependencies {
  activities: ActivityRepository;
  categories: CategoryRepository;
  clock: Clock;
}

function decodeActivityCursor(cursor: string | undefined): ActivityPosition | undefined {
  if (cursor === undefined) return undefined;
  const [createdAt = "", id = ""] = decodeCursor(cursor, CURSOR_KEY_COUNT);
  const position = { createdAt: new Date(createdAt), id };
  if (Number.isNaN(position.createdAt.getTime())) throw invalidCursorError();
  return position;
}

function activityNotFound(): NotFoundError {
  return new NotFoundError("Activity not found");
}

export class ActivityService {
  constructor(private readonly deps: ActivityServiceDependencies) {}

  /** One page of a day's activities, oldest first. */
  async list(userId: string, input: ActivityListInput): Promise<Page<ActivityRecord>> {
    const date = requireCalendarDate(input.date, QUERY_DATE_PATH);
    const rows = await this.deps.activities.listForDay(userId, date, {
      after: decodeActivityCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (activity) => [activity.createdAt.toISOString(), activity.id]);
  }

  /** Logs an activity, once per device-made ID: a retry gets the saved one back. */
  async create(userId: string, input: CreateActivityInput): Promise<CreateResult<ActivityRecord>> {
    const { activities } = this.deps;
    return createOnce(input.id, {
      findSaved: (id) => activities.findById(userId, id),
      create: async () => activities.create(userId, await this.toNewActivity(userId, input)),
      createWithId: async (id) =>
        activities.createWithId(userId, id, await this.toNewActivity(userId, input)),
    });
  }

  private async toNewActivity(userId: string, input: CreateActivityInput): Promise<NewActivity> {
    const date = requireCalendarDate(input.date, BODY_DATE_PATH);
    const title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    if (input.categoryId !== undefined) await this.assertActivityCategory(userId, input.categoryId);
    const isDone = input.isDone ?? false;
    return {
      date,
      title,
      categoryId: input.categoryId ?? null,
      minutes: input.minutes ?? DEFAULT_MINUTES,
      isDone,
      doneAt: isDone ? this.deps.clock.now() : null,
    };
  }

  async update(
    userId: string,
    activityId: string,
    input: UpdateActivityInput,
  ): Promise<ActivityRecord> {
    const existing = await this.deps.activities.findById(userId, activityId);
    if (!existing) throw activityNotFound();
    if (typeof input.categoryId === "string") {
      await this.assertActivityCategory(userId, input.categoryId);
    }

    const updated = await this.deps.activities.update(
      userId,
      activityId,
      this.buildChanges(existing, input),
    );
    if (!updated) throw activityNotFound();
    return updated;
  }

  async delete(userId: string, activityId: string): Promise<void> {
    if (!(await this.deps.activities.delete(userId, activityId))) throw activityNotFound();
  }

  /** Carries a day's unfinished activities to another day, e.g. yesterday's onto today. */
  async moveUnfinished(userId: string, fromDate: string, toDate: string): Promise<number> {
    const from = requireCalendarDate(fromDate, "/body/fromDate");
    const to = requireCalendarDate(toDate, "/body/toDate");
    if (from === to) {
      throw new ValidationError("Choose a different day to move to", [
        { path: "/body/toDate", message: "must differ from fromDate" },
      ]);
    }
    return this.deps.activities.moveUnfinished(userId, from, to);
  }

  /** Progress for the Today hero: done / total and minutes. */
  async summarizeDay(userId: string, date: CalendarDate): Promise<ActivityDaySummary> {
    const day = requireCalendarDate(date, QUERY_DATE_PATH);
    return { date: day, ...(await this.deps.activities.totalsForDay(userId, day)) };
  }

  /**
   * Keeps `doneAt` in step with `isDone`: set when first ticked, kept on a repeat tick, cleared on
   * untick.
   */
  private buildChanges(existing: ActivityRecord, input: UpdateActivityInput): ActivityChanges {
    const changes: ActivityChanges = {};
    if (input.date !== undefined) changes.date = requireCalendarDate(input.date, BODY_DATE_PATH);
    if (input.title !== undefined) {
      changes.title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    }
    if (input.categoryId !== undefined) changes.categoryId = input.categoryId;
    if (input.minutes !== undefined) changes.minutes = input.minutes;
    if (input.isDone !== undefined && input.isDone !== existing.isDone) {
      changes.isDone = input.isDone;
      changes.doneAt = input.isDone ? this.deps.clock.now() : null;
    }
    return changes;
  }

  private assertActivityCategory(userId: string, categoryId: string): Promise<void> {
    return assertCategoryOfKind(this.deps.categories, userId, categoryId, "ACTIVITY");
  }
}
