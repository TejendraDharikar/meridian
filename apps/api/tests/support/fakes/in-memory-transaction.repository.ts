import { randomUUID } from "node:crypto";
import type { DateRange } from "../../../src/lib/calendar-date.js";
import type {
  CategorySpendRow,
  DailyTotal,
  NewTransaction,
  TransactionChanges,
  TransactionListQuery,
  TransactionPosition,
  TransactionRecord,
  TransactionRepository,
  TransactionTotal,
} from "../../../src/repositories/transaction.repository.js";
import type { InMemoryCategoryRepository } from "./in-memory-category.repository.js";

interface StoredTransaction {
  userId: string;
  deletedAt: Date | null;
  record: TransactionRecord;
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Negative when `a` comes first in newest-first order. */
function compareNewestFirst(a: TransactionPosition, b: TransactionPosition): number {
  return (
    compareText(b.date, a.date) ||
    b.createdAt.getTime() - a.createdAt.getTime() ||
    compareText(b.id, a.id)
  );
}

function isInRange(record: TransactionRecord, range: DateRange): boolean {
  return record.date >= range.first && record.date <= range.last;
}

export class InMemoryTransactionRepository implements TransactionRepository {
  readonly transactions = new Map<string, StoredTransaction>();
  /** Each new row is 1 ms newer than the last, so sort order is predictable in tests. */
  private nextCreatedAt = new Date("2026-11-28T00:00:00Z").getTime();

  constructor(private readonly categories: InMemoryCategoryRepository) {}

  list(userId: string, query: TransactionListQuery): Promise<TransactionRecord[]> {
    const rows = this.liveRecordsFor(userId)
      .filter((record) => query.from === undefined || record.date >= query.from)
      .filter((record) => query.to === undefined || record.date <= query.to)
      .filter((record) => !query.type || record.type === query.type)
      .filter((record) => !query.categoryId || record.categoryId === query.categoryId)
      .filter((record) => !query.after || compareNewestFirst(record, query.after) > 0)
      .sort(compareNewestFirst)
      .slice(0, query.take);
    return Promise.resolve(rows);
  }

  findById(userId: string, transactionId: string): Promise<TransactionRecord | null> {
    const stored = this.transactions.get(transactionId);
    const isVisible = stored?.userId === userId && stored.deletedAt === null;
    return Promise.resolve(isVisible ? stored.record : null);
  }

  create(userId: string, transaction: NewTransaction): Promise<TransactionRecord> {
    return Promise.resolve(this.store(userId, randomUUID(), transaction));
  }

  /** Like the database, a soft-deleted transaction still holds its ID. */
  createWithId(
    userId: string,
    id: string,
    transaction: NewTransaction,
  ): Promise<TransactionRecord | undefined> {
    if (this.transactions.has(id)) return Promise.resolve(undefined);
    return Promise.resolve(this.store(userId, id, transaction));
  }

  private store(userId: string, id: string, transaction: NewTransaction): TransactionRecord {
    const createdAt = new Date(this.nextCreatedAt++);
    const record = {
      id,
      createdAt,
      updatedAt: createdAt,
      recurringTransactionId: null,
      ...transaction,
    };
    this.transactions.set(record.id, { userId, deletedAt: null, record });
    return record;
  }

  async update(
    userId: string,
    transactionId: string,
    changes: TransactionChanges,
  ): Promise<TransactionRecord | null> {
    const existing = await this.findById(userId, transactionId);
    if (!existing) return null;
    const record = { ...existing, ...changes, updatedAt: new Date() };
    this.transactions.set(transactionId, { userId, deletedAt: null, record });
    return record;
  }

  /** Test helper: links a stored transaction to the rule that recorded it. */
  markRecurring(transactionId: string, recurringTransactionId: string): Promise<void> {
    const stored = this.transactions.get(transactionId);
    if (stored) {
      this.transactions.set(transactionId, {
        ...stored,
        record: { ...stored.record, recurringTransactionId },
      });
    }
    return Promise.resolve();
  }

  async softDelete(userId: string, transactionId: string, at: Date): Promise<boolean> {
    const existing = await this.findById(userId, transactionId);
    if (!existing) return false;
    this.transactions.set(transactionId, { userId, deletedAt: at, record: existing });
    return true;
  }

  totalsByCurrencyAndType(userId: string, range: DateRange): Promise<TransactionTotal[]> {
    const totals = new Map<string, TransactionTotal>();
    for (const record of this.liveRecordsFor(userId).filter((row) => isInRange(row, range))) {
      const key = `${record.currency}:${record.type}`;
      const total = totals.get(key) ?? {
        currency: record.currency,
        type: record.type,
        amountMinor: 0n,
      };
      totals.set(key, { ...total, amountMinor: total.amountMinor + BigInt(record.amountMinor) });
    }
    return Promise.resolve([...totals.values()]);
  }

  dailyTotals(userId: string, range: DateRange, currency: string): Promise<DailyTotal[]> {
    const totals = new Map<string, DailyTotal>();
    const rows = this.liveRecordsFor(userId).filter(
      (row) => row.currency === currency && isInRange(row, range),
    );
    for (const record of rows) {
      const key = `${record.date}:${record.type}`;
      const total = totals.get(key) ?? { date: record.date, type: record.type, amountMinor: 0n };
      totals.set(key, { ...total, amountMinor: total.amountMinor + BigInt(record.amountMinor) });
    }
    return Promise.resolve([...totals.values()]);
  }

  async expensesByCategory(
    userId: string,
    range: DateRange,
    currency: string,
  ): Promise<CategorySpendRow[]> {
    const sums = new Map<string | null, bigint>();
    const expenses = this.liveRecordsFor(userId).filter(
      (row) => row.type === "EXPENSE" && row.currency === currency && isInRange(row, range),
    );
    for (const record of expenses) {
      sums.set(record.categoryId, (sums.get(record.categoryId) ?? 0n) + BigInt(record.amountMinor));
    }
    const rows: CategorySpendRow[] = [];
    for (const [categoryId, amountMinor] of sums) {
      const category = categoryId ? await this.categories.findById(userId, categoryId) : null;
      rows.push({ categoryId, categoryName: category?.name ?? null, amountMinor });
    }
    return rows;
  }

  private liveRecordsFor(userId: string): TransactionRecord[] {
    return [...this.transactions.values()]
      .filter((stored) => stored.userId === userId && stored.deletedAt === null)
      .map((stored) => stored.record);
  }
}
