import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { ConflictError } from "../errors/app-errors.js";
import { type CalendarDate, fromDateColumn, toDateColumn } from "../lib/calendar-date.js";

export interface MetricRecord {
  id: string;
  name: string;
  unit: string | null;
  goalMin: number | null;
  goalMax: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewMetric {
  name: string;
  unit: string | null;
  goalMin: number | null;
  goalMax: number | null;
}

export type MetricChanges = Partial<NewMetric>;

/** Position in the name-then-id sort order; the next page starts after it. */
export interface MetricPosition {
  name: string;
  id: string;
}

export interface MetricListQuery {
  after?: MetricPosition | undefined;
  /** Rows to fetch; the service asks for one more than the page size. */
  take: number;
}

export interface MetricEntryRecord {
  id: string;
  metricId: string;
  date: CalendarDate;
  value: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface MetricEntryListQuery {
  from?: CalendarDate | undefined;
  to?: CalendarDate | undefined;
  /** Entries are unique per day, so the last day seen is enough to resume. */
  afterDate?: CalendarDate | undefined;
  take: number;
}

export interface MetricRepository {
  list(userId: string, query: MetricListQuery): Promise<MetricRecord[]>;
  findById(userId: string, metricId: string): Promise<MetricRecord | null>;
  /** Throws ConflictError when the user already has a metric with that name. */
  create(userId: string, metric: NewMetric): Promise<MetricRecord>;
  /** Returns null when the metric does not exist for this user. Throws ConflictError on a duplicate name. */
  update(userId: string, metricId: string, changes: MetricChanges): Promise<MetricRecord | null>;
  /** Returns false when the metric does not exist for this user. Its entries go with it. */
  delete(userId: string, metricId: string): Promise<boolean>;

  /** Entries oldest first. The caller has already checked that the metric is the user's. */
  listEntries(
    userId: string,
    metricId: string,
    query: MetricEntryListQuery,
  ): Promise<MetricEntryRecord[]>;
  /** Creates the day's entry or replaces its value. */
  upsertEntry(
    userId: string,
    metricId: string,
    date: CalendarDate,
    value: number,
  ): Promise<MetricEntryRecord>;
  /** Returns false when there is no entry for that day. */
  deleteEntry(userId: string, metricId: string, date: CalendarDate): Promise<boolean>;
}

const METRIC_FIELDS = {
  id: true,
  name: true,
  unit: true,
  goalMin: true,
  goalMax: true,
  createdAt: true,
  updatedAt: true,
} as const;

const ENTRY_FIELDS = {
  id: true,
  metricId: true,
  date: true,
  value: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface MetricEntryRow extends Omit<MetricEntryRecord, "date"> {
  date: Date;
}

function toEntryRecord(row: MetricEntryRow): MetricEntryRecord {
  return { ...row, date: fromDateColumn(row.date) };
}

function duplicateNameError(cause: unknown): ConflictError {
  return new ConflictError("You already have a metric with this name", { cause });
}

/** AND keeps the range and cursor conditions on `date` from overwriting each other. */
function entryDateWhere({ from, to, afterDate }: MetricEntryListQuery) {
  return {
    AND: [
      from === undefined ? {} : { date: { gte: toDateColumn(from) } },
      to === undefined ? {} : { date: { lte: toDateColumn(to) } },
      afterDate === undefined ? {} : { date: { gt: toDateColumn(afterDate) } },
    ],
  };
}

export class PrismaMetricRepository implements MetricRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string, { after, take }: MetricListQuery): Promise<MetricRecord[]> {
    return this.prisma.metric.findMany({
      where: {
        userId,
        ...(after
          ? { OR: [{ name: { gt: after.name } }, { name: after.name, id: { gt: after.id } }] }
          : {}),
      },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      take,
      select: METRIC_FIELDS,
    });
  }

  findById(userId: string, metricId: string): Promise<MetricRecord | null> {
    return this.prisma.metric.findFirst({
      where: { id: metricId, userId },
      select: METRIC_FIELDS,
    });
  }

  async create(userId: string, metric: NewMetric): Promise<MetricRecord> {
    try {
      return await this.prisma.metric.create({
        data: { ...metric, userId },
        select: METRIC_FIELDS,
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error)) throw duplicateNameError(error);
      throw error;
    }
  }

  async update(
    userId: string,
    metricId: string,
    changes: MetricChanges,
  ): Promise<MetricRecord | null> {
    try {
      const { count } = await this.prisma.metric.updateMany({
        where: { id: metricId, userId },
        data: changes,
      });
      return count === 0 ? null : await this.findById(userId, metricId);
    } catch (error) {
      if (isUniqueConstraintViolation(error)) throw duplicateNameError(error);
      throw error;
    }
  }

  async delete(userId: string, metricId: string): Promise<boolean> {
    // Entries are removed by the ON DELETE CASCADE foreign key.
    const { count } = await this.prisma.metric.deleteMany({ where: { id: metricId, userId } });
    return count > 0;
  }

  async listEntries(
    userId: string,
    metricId: string,
    query: MetricEntryListQuery,
  ): Promise<MetricEntryRecord[]> {
    const rows = await this.prisma.metricEntry.findMany({
      where: { userId, metricId, ...entryDateWhere(query) },
      orderBy: { date: "asc" },
      take: query.take,
      select: ENTRY_FIELDS,
    });
    return rows.map(toEntryRecord);
  }

  async upsertEntry(
    userId: string,
    metricId: string,
    date: CalendarDate,
    value: number,
  ): Promise<MetricEntryRecord> {
    try {
      return await this.upsertEntryOnce(userId, metricId, date, value);
    } catch (error) {
      // Two saves for the same new day can both try to insert; the loser retries as an update.
      if (!isUniqueConstraintViolation(error)) throw error;
      return this.upsertEntryOnce(userId, metricId, date, value);
    }
  }

  async deleteEntry(userId: string, metricId: string, date: CalendarDate): Promise<boolean> {
    const { count } = await this.prisma.metricEntry.deleteMany({
      where: { userId, metricId, date: toDateColumn(date) },
    });
    return count > 0;
  }

  private async upsertEntryOnce(
    userId: string,
    metricId: string,
    date: CalendarDate,
    value: number,
  ): Promise<MetricEntryRecord> {
    const day = toDateColumn(date);
    const row = await this.prisma.metricEntry.upsert({
      where: { metricId_date: { metricId, date: day } },
      create: { userId, metricId, date: day, value },
      update: { value },
      select: ENTRY_FIELDS,
    });
    return toEntryRecord(row);
  }
}
