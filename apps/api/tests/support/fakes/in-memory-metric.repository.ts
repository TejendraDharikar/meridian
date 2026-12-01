import { randomUUID } from "node:crypto";
import { ConflictError } from "../../../src/errors/app-errors.js";
import type { CalendarDate } from "../../../src/lib/calendar-date.js";
import type {
  MetricChanges,
  MetricEntryListQuery,
  MetricEntryRecord,
  MetricListQuery,
  MetricPosition,
  MetricRecord,
  MetricRepository,
  NewMetric,
} from "../../../src/repositories/metric.repository.js";

interface Owned<Item> {
  userId: string;
  record: Item;
}

function compareByNameThenId(a: MetricPosition, b: MetricPosition): number {
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function isInRange(date: CalendarDate, { from, to, afterDate }: MetricEntryListQuery): boolean {
  return (
    (from === undefined || date >= from) &&
    (to === undefined || date <= to) &&
    (afterDate === undefined || date > afterDate)
  );
}

/** Mirrors the database, where metric names are citext (case-insensitive). */
function sameName(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}

export class InMemoryMetricRepository implements MetricRepository {
  readonly metrics = new Map<string, Owned<MetricRecord>>();
  readonly entries = new Map<string, Owned<MetricEntryRecord>>();

  list(userId: string, { after, take }: MetricListQuery): Promise<MetricRecord[]> {
    const rows = this.metricsOf(userId)
      .filter((metric) => !after || compareByNameThenId(metric, after) > 0)
      .sort(compareByNameThenId)
      .slice(0, take);
    return Promise.resolve(rows);
  }

  findById(userId: string, metricId: string): Promise<MetricRecord | null> {
    const stored = this.metrics.get(metricId);
    return Promise.resolve(stored?.userId === userId ? stored.record : null);
  }

  create(userId: string, metric: NewMetric): Promise<MetricRecord> {
    if (this.hasDuplicate(userId, metric.name)) {
      return Promise.reject(new ConflictError("duplicate metric"));
    }
    const now = new Date();
    const record = { id: randomUUID(), createdAt: now, updatedAt: now, ...metric };
    this.metrics.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  update(userId: string, metricId: string, changes: MetricChanges): Promise<MetricRecord | null> {
    const stored = this.metrics.get(metricId);
    if (stored?.userId !== userId) return Promise.resolve(null);
    if (changes.name !== undefined && this.hasDuplicate(userId, changes.name, metricId)) {
      return Promise.reject(new ConflictError("duplicate metric"));
    }
    const record = { ...stored.record, ...changes, updatedAt: new Date() };
    this.metrics.set(metricId, { userId, record });
    return Promise.resolve(record);
  }

  delete(userId: string, metricId: string): Promise<boolean> {
    if (this.metrics.get(metricId)?.userId !== userId) return Promise.resolve(false);
    this.metrics.delete(metricId);
    for (const [key, stored] of this.entries) {
      if (stored.record.metricId === metricId) this.entries.delete(key);
    }
    return Promise.resolve(true);
  }

  listEntries(
    userId: string,
    metricId: string,
    query: MetricEntryListQuery,
  ): Promise<MetricEntryRecord[]> {
    const rows = [...this.entries.values()]
      .filter((stored) => stored.userId === userId && stored.record.metricId === metricId)
      .map((stored) => stored.record)
      .filter((entry) => isInRange(entry.date, query))
      .sort((a, b) => (a.date < b.date ? -1 : 1))
      .slice(0, query.take);
    return Promise.resolve(rows);
  }

  upsertEntry(
    userId: string,
    metricId: string,
    date: CalendarDate,
    value: number,
  ): Promise<MetricEntryRecord> {
    const key = `${metricId}/${date}`;
    const now = new Date();
    const existing = this.entries.get(key)?.record;
    const record = existing
      ? { ...existing, value, updatedAt: now }
      : { id: randomUUID(), metricId, date, value, createdAt: now, updatedAt: now };
    this.entries.set(key, { userId, record });
    return Promise.resolve(record);
  }

  deleteEntry(userId: string, metricId: string, date: CalendarDate): Promise<boolean> {
    const key = `${metricId}/${date}`;
    if (this.entries.get(key)?.userId !== userId) return Promise.resolve(false);
    this.entries.delete(key);
    return Promise.resolve(true);
  }

  private metricsOf(userId: string): MetricRecord[] {
    return [...this.metrics.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record);
  }

  private hasDuplicate(userId: string, name: string, exceptId?: string): boolean {
    return this.metricsOf(userId).some(
      (metric) => sameName(metric.name, name) && metric.id !== exceptId,
    );
  }
}
