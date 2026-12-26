import type { PrismaClient } from "../db/prisma-client.js";
import {
  type CalendarDate,
  type DateRange,
  fromDateColumn,
  toDateColumn,
} from "../lib/calendar-date.js";

export interface DoneActivityDay {
  date: CalendarDate;
  count: number;
  minutes: number;
}

export interface MetricValues {
  metricId: string;
  name: string;
  unit: string | null;
  goalMin: number | null;
  goalMax: number | null;
  entries: { date: CalendarDate; value: number }[];
}

/** Reads across a period that no single screen's repository has. */
export interface InsightsRepository {
  /** Activities ticked done, added up per day. Days without any are left out. */
  listDoneActivityDays(userId: string, range: DateRange): Promise<DoneActivityDay[]>;
  /** Metrics with at least one value in the range, by name, with those values. */
  listMetricValues(userId: string, range: DateRange): Promise<MetricValues[]>;
}

function inRange({ first, last }: DateRange) {
  return { gte: toDateColumn(first), lte: toDateColumn(last) };
}

export class PrismaInsightsRepository implements InsightsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listDoneActivityDays(userId: string, range: DateRange): Promise<DoneActivityDay[]> {
    const groups = await this.prisma.activity.groupBy({
      by: ["date"],
      where: { userId, isDone: true, date: inRange(range) },
      _count: { _all: true },
      _sum: { minutes: true },
    });
    return groups.map((group) => ({
      date: fromDateColumn(group.date),
      count: group._count._all,
      minutes: group._sum.minutes ?? 0,
    }));
  }

  async listMetricValues(userId: string, range: DateRange): Promise<MetricValues[]> {
    const date = inRange(range);
    const metrics = await this.prisma.metric.findMany({
      where: { userId, entries: { some: { date } } },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: {
        id: true,
        name: true,
        unit: true,
        goalMin: true,
        goalMax: true,
        entries: { where: { date }, select: { date: true, value: true } },
      },
    });
    return metrics.map(({ id, entries, ...metric }) => ({
      metricId: id,
      ...metric,
      entries: entries.map((entry) => ({ value: entry.value, date: fromDateColumn(entry.date) })),
    }));
  }
}
