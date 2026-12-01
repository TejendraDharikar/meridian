import { randomUUID } from "node:crypto";
import type { CalendarDate } from "../../../src/lib/calendar-date.js";
import type {
  NewRecurring,
  RecurringChanges,
  RecurringRecord,
  RecurringRepository,
} from "../../../src/repositories/recurring-transaction.repository.js";
import type { InMemoryTransactionRepository } from "./in-memory-transaction.repository.js";

interface StoredRule {
  userId: string;
  record: RecurringRecord;
}

/** Rules in memory; repeats are written into the in-memory transactions like the real ones. */
export class InMemoryRecurringRepository implements RecurringRepository {
  readonly rules = new Map<string, StoredRule>();
  /** (rule, date) pairs already recorded, mirroring the database's unique index. */
  private readonly recordedDates = new Set<string>();

  constructor(private readonly transactions: InMemoryTransactionRepository) {}

  list(userId: string): Promise<RecurringRecord[]> {
    return Promise.resolve(this.recordsFor(userId));
  }

  findById(userId: string, id: string): Promise<RecurringRecord | null> {
    const stored = this.rules.get(id);
    return Promise.resolve(stored?.userId === userId ? stored.record : null);
  }

  listDue(userId: string, today: CalendarDate): Promise<RecurringRecord[]> {
    const due = this.recordsFor(userId).filter(
      (rule) => rule.pausedAt === null && rule.nextDate <= today,
    );
    return Promise.resolve(due);
  }

  create(userId: string, rule: NewRecurring): Promise<RecurringRecord> {
    const now = new Date();
    const record = { id: randomUUID(), pausedAt: null, createdAt: now, updatedAt: now, ...rule };
    this.rules.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  async update(
    userId: string,
    id: string,
    changes: RecurringChanges,
  ): Promise<RecurringRecord | null> {
    const existing = await this.findById(userId, id);
    if (!existing) return null;
    const record = { ...existing, ...changes, updatedAt: new Date() };
    this.rules.set(id, { userId, record });
    return record;
  }

  delete(userId: string, id: string): Promise<boolean> {
    if (this.rules.get(id)?.userId !== userId) return Promise.resolve(false);
    this.rules.delete(id);
    return Promise.resolve(true);
  }

  async recordRepeats(
    userId: string,
    rule: RecurringRecord,
    dates: readonly CalendarDate[],
    nextDate: CalendarDate,
  ): Promise<number> {
    let recorded = 0;
    for (const date of dates) {
      const key = `${rule.id}:${date}`;
      if (this.recordedDates.has(key)) continue;
      this.recordedDates.add(key);
      const created = await this.transactions.create(userId, {
        type: rule.type,
        amountMinor: rule.amountMinor,
        currency: rule.currency,
        date,
        categoryId: rule.categoryId,
        note: rule.note,
      });
      await this.transactions.markRecurring(created.id, rule.id);
      recorded++;
    }
    const stored = this.rules.get(rule.id);
    if (stored && stored.record.nextDate < nextDate) {
      this.rules.set(rule.id, { ...stored, record: { ...stored.record, nextDate } });
    }
    return recorded;
  }

  private recordsFor(userId: string): RecurringRecord[] {
    return [...this.rules.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record);
  }
}
