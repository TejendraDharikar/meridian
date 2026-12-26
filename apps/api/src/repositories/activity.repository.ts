import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { type CalendarDate, fromDateColumn, toDateColumn } from "../lib/calendar-date.js";

export interface ActivityRecord {
  id: string;
  date: CalendarDate;
  title: string;
  categoryId: string | null;
  minutes: number;
  isDone: boolean;
  doneAt: Date | null;
  /** The routine that added it, if any (ADR 0023). */
  routineId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewActivity {
  date: CalendarDate;
  title: string;
  categoryId: string | null;
  minutes: number;
  isDone: boolean;
  doneAt: Date | null;
}

export type ActivityChanges = Partial<NewActivity>;

/** Position in the createdAt-then-id sort order; the next page starts after it. */
export interface ActivityPosition {
  createdAt: Date;
  id: string;
}

export interface ActivityListQuery {
  after?: ActivityPosition | undefined;
  /** Rows to fetch; the service asks for one more than the page size. */
  take: number;
}

export interface ActivityDayTotals {
  totalCount: number;
  doneCount: number;
  minutesLogged: number;
  minutesPlanned: number;
}

export interface ActivityRepository {
  listForDay(
    userId: string,
    date: CalendarDate,
    query: ActivityListQuery,
  ): Promise<ActivityRecord[]>;
  findById(userId: string, activityId: string): Promise<ActivityRecord | null>;
  create(userId: string, activity: NewActivity): Promise<ActivityRecord>;
  /** Saves with a device-made ID; undefined when any activity already has that ID. */
  createWithId(
    userId: string,
    id: string,
    activity: NewActivity,
  ): Promise<ActivityRecord | undefined>;
  /** Returns null when the activity does not exist for this user. */
  update(
    userId: string,
    activityId: string,
    changes: ActivityChanges,
  ): Promise<ActivityRecord | null>;
  /** Returns false when the activity does not exist for this user. */
  delete(userId: string, activityId: string): Promise<boolean>;
  totalsForDay(userId: string, date: CalendarDate): Promise<ActivityDayTotals>;
  /** Moves the day's activities not yet done to another day. Returns how many moved. */
  moveUnfinished(userId: string, fromDate: CalendarDate, toDate: CalendarDate): Promise<number>;
}

const ACTIVITY_FIELDS = {
  id: true,
  date: true,
  title: true,
  categoryId: true,
  minutes: true,
  isDone: true,
  doneAt: true,
  routineId: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface ActivityRow extends Omit<ActivityRecord, "date"> {
  date: Date;
}

function toActivityRecord(row: ActivityRow): ActivityRecord {
  return { ...row, date: fromDateColumn(row.date) };
}

function toActivityData(changes: ActivityChanges) {
  const { date, ...rest } = changes;
  return { ...rest, ...(date === undefined ? {} : { date: toDateColumn(date) }) };
}

export class PrismaActivityRepository implements ActivityRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listForDay(
    userId: string,
    date: CalendarDate,
    { after, take }: ActivityListQuery,
  ): Promise<ActivityRecord[]> {
    const rows = await this.prisma.activity.findMany({
      where: {
        userId,
        date: toDateColumn(date),
        ...(after
          ? {
              OR: [
                { createdAt: { gt: after.createdAt } },
                { createdAt: after.createdAt, id: { gt: after.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      take,
      select: ACTIVITY_FIELDS,
    });
    return rows.map(toActivityRecord);
  }

  async findById(userId: string, activityId: string): Promise<ActivityRecord | null> {
    const row = await this.prisma.activity.findFirst({
      where: { id: activityId, userId },
      select: ACTIVITY_FIELDS,
    });
    return row ? toActivityRecord(row) : null;
  }

  async create(userId: string, activity: NewActivity): Promise<ActivityRecord> {
    const row = await this.prisma.activity.create({
      data: { ...activity, date: toDateColumn(activity.date), userId },
      select: ACTIVITY_FIELDS,
    });
    return toActivityRecord(row);
  }

  async createWithId(
    userId: string,
    id: string,
    activity: NewActivity,
  ): Promise<ActivityRecord | undefined> {
    try {
      const row = await this.prisma.activity.create({
        data: { ...activity, id, date: toDateColumn(activity.date), userId },
        select: ACTIVITY_FIELDS,
      });
      return toActivityRecord(row);
    } catch (error) {
      // The ID is the only unique key an activity has, so this means the ID is taken.
      if (isUniqueConstraintViolation(error)) return undefined;
      throw error;
    }
  }

  async update(
    userId: string,
    activityId: string,
    changes: ActivityChanges,
  ): Promise<ActivityRecord | null> {
    const { count } = await this.prisma.activity.updateMany({
      where: { id: activityId, userId },
      data: toActivityData(changes),
    });
    return count === 0 ? null : this.findById(userId, activityId);
  }

  async delete(userId: string, activityId: string): Promise<boolean> {
    const { count } = await this.prisma.activity.deleteMany({ where: { id: activityId, userId } });
    return count > 0;
  }

  async moveUnfinished(
    userId: string,
    fromDate: CalendarDate,
    toDate: CalendarDate,
  ): Promise<number> {
    const { count } = await this.prisma.activity.updateMany({
      where: { userId, date: toDateColumn(fromDate), isDone: false },
      data: { date: toDateColumn(toDate) },
    });
    return count;
  }

  /** One grouped query: a row for done activities and a row for the rest. */
  async totalsForDay(userId: string, date: CalendarDate): Promise<ActivityDayTotals> {
    const groups = await this.prisma.activity.groupBy({
      by: ["isDone"],
      where: { userId, date: toDateColumn(date) },
      _count: { _all: true },
      _sum: { minutes: true },
    });
    const done = groups.find((group) => group.isDone);
    const totals = { totalCount: 0, doneCount: 0, minutesLogged: 0, minutesPlanned: 0 };
    for (const group of groups) {
      totals.totalCount += group._count._all;
      totals.minutesPlanned += group._sum.minutes ?? 0;
    }
    totals.doneCount = done?._count._all ?? 0;
    totals.minutesLogged = done?._sum.minutes ?? 0;
    return totals;
  }
}
