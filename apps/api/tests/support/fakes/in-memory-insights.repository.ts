import type { DateRange } from "../../../src/lib/calendar-date.js";
import type {
  DoneActivityDay,
  InsightsRepository,
  MetricValues,
} from "../../../src/repositories/insights.repository.js";

function isWithin(date: string, { first, last }: DateRange): boolean {
  return date >= first && date <= last;
}

/** Rows set directly by a test, filtered by range; the Prisma version has integration tests. */
export class InMemoryInsightsRepository implements InsightsRepository {
  activityDays: DoneActivityDay[] = [];
  metrics: MetricValues[] = [];

  listDoneActivityDays(_userId: string, range: DateRange): Promise<DoneActivityDay[]> {
    return Promise.resolve(this.activityDays.filter((day) => isWithin(day.date, range)));
  }

  listMetricValues(_userId: string, range: DateRange): Promise<MetricValues[]> {
    const metrics = this.metrics.map((metric) => ({
      ...metric,
      entries: metric.entries.filter((entry) => isWithin(entry.date, range)),
    }));
    return Promise.resolve(metrics.filter((metric) => metric.entries.length > 0));
  }
}
