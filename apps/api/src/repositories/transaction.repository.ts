import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import type { TransactionType } from "../generated/prisma/enums.js";
import {
  type CalendarDate,
  type DateRange,
  fromDateColumn,
  toDateColumn,
} from "../lib/calendar-date.js";
import { toSafeAmount } from "../lib/money-amount.js";

export type { TransactionType };

export interface TransactionRecord {
  id: string;
  type: TransactionType;
  amountMinor: number;
  currency: string;
  date: CalendarDate;
  categoryId: string | null;
  note: string | null;
  /** The rule that recorded it, if any (ADR 0021). */
  recurringTransactionId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewTransaction {
  type: TransactionType;
  amountMinor: number;
  currency: string;
  date: CalendarDate;
  categoryId: string | null;
  note: string | null;
}

export type TransactionChanges = Partial<NewTransaction>;

/** Position in the newest-first order (date, createdAt, id); the next page starts after it. */
export interface TransactionPosition {
  date: CalendarDate;
  createdAt: Date;
  id: string;
}

export interface TransactionListQuery {
  from?: CalendarDate | undefined;
  to?: CalendarDate | undefined;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  after?: TransactionPosition | undefined;
  /** Rows to fetch; the service asks for one more than the page size. */
  take: number;
}

/** Sum of one currency and type in a period, still as bigint so totals cannot overflow. */
export interface TransactionTotal {
  currency: string;
  type: TransactionType;
  amountMinor: bigint;
}

/** One day's total of one type in one currency, still bigint. */
export interface DailyTotal {
  date: CalendarDate;
  type: TransactionType;
  amountMinor: bigint;
}

export interface CategorySpendRow {
  categoryId: string | null;
  categoryName: string | null;
  amountMinor: bigint;
}

/** Soft-deleted transactions are invisible to every method. */
export interface TransactionRepository {
  list(userId: string, query: TransactionListQuery): Promise<TransactionRecord[]>;
  findById(userId: string, transactionId: string): Promise<TransactionRecord | null>;
  create(userId: string, transaction: NewTransaction): Promise<TransactionRecord>;
  /**
   * Saves with a device-made ID; undefined when any transaction already has that ID, including a
   * soft-deleted one.
   */
  createWithId(
    userId: string,
    id: string,
    transaction: NewTransaction,
  ): Promise<TransactionRecord | undefined>;
  /** Returns null when the transaction does not exist for this user. */
  update(
    userId: string,
    transactionId: string,
    changes: TransactionChanges,
  ): Promise<TransactionRecord | null>;
  /** Returns false when the transaction does not exist for this user. */
  softDelete(userId: string, transactionId: string, at: Date): Promise<boolean>;
  totalsByCurrencyAndType(userId: string, range: DateRange): Promise<TransactionTotal[]>;
  /** Totals per day and type in one currency, for days that have any; at most one row per pair. */
  dailyTotals(userId: string, range: DateRange, currency: string): Promise<DailyTotal[]>;
  /** Expenses in one currency grouped by category, in no particular order. */
  expensesByCategory(
    userId: string,
    range: DateRange,
    currency: string,
  ): Promise<CategorySpendRow[]>;
}

const TRANSACTION_FIELDS = {
  id: true,
  type: true,
  amountMinor: true,
  currency: true,
  date: true,
  categoryId: true,
  note: true,
  recurringTransactionId: true,
  createdAt: true,
  updatedAt: true,
} as const;

const NEWEST_FIRST = [{ date: "desc" }, { createdAt: "desc" }, { id: "desc" }] as const;

interface TransactionRow extends Omit<TransactionRecord, "date" | "amountMinor"> {
  date: Date;
  amountMinor: bigint;
}

function toTransactionRecord(row: TransactionRow): TransactionRecord {
  return { ...row, date: fromDateColumn(row.date), amountMinor: toSafeAmount(row.amountMinor) };
}

function toTransactionRow(userId: string, transaction: NewTransaction) {
  return {
    ...transaction,
    userId,
    date: toDateColumn(transaction.date),
    amountMinor: BigInt(transaction.amountMinor),
  };
}

function toTransactionData(changes: TransactionChanges) {
  const { date, amountMinor, ...rest } = changes;
  return {
    ...rest,
    ...(date === undefined ? {} : { date: toDateColumn(date) }),
    ...(amountMinor === undefined ? {} : { amountMinor: BigInt(amountMinor) }),
  };
}

function dateFilter(from: CalendarDate | undefined, to: CalendarDate | undefined) {
  if (from === undefined && to === undefined) return {};
  return {
    date: {
      ...(from === undefined ? {} : { gte: toDateColumn(from) }),
      ...(to === undefined ? {} : { lte: toDateColumn(to) }),
    },
  };
}

/** Rows strictly after `after` in newest-first order. */
function afterFilter(after: TransactionPosition | undefined) {
  if (!after) return {};
  const date = toDateColumn(after.date);
  return {
    OR: [
      { date: { lt: date } },
      { date, createdAt: { lt: after.createdAt } },
      { date, createdAt: after.createdAt, id: { lt: after.id } },
    ],
  };
}

function rangeFilter(range: DateRange) {
  return { date: { gte: toDateColumn(range.first), lte: toDateColumn(range.last) } };
}

export class PrismaTransactionRepository implements TransactionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, query: TransactionListQuery): Promise<TransactionRecord[]> {
    const rows = await this.prisma.transaction.findMany({
      where: {
        userId,
        deletedAt: null,
        ...dateFilter(query.from, query.to),
        ...(query.type ? { type: query.type } : {}),
        ...(query.categoryId ? { categoryId: query.categoryId } : {}),
        ...afterFilter(query.after),
      },
      orderBy: [...NEWEST_FIRST],
      take: query.take,
      select: TRANSACTION_FIELDS,
    });
    return rows.map(toTransactionRecord);
  }

  async findById(userId: string, transactionId: string): Promise<TransactionRecord | null> {
    const row = await this.prisma.transaction.findFirst({
      where: { id: transactionId, userId, deletedAt: null },
      select: TRANSACTION_FIELDS,
    });
    return row ? toTransactionRecord(row) : null;
  }

  async create(userId: string, transaction: NewTransaction): Promise<TransactionRecord> {
    const row = await this.prisma.transaction.create({
      data: toTransactionRow(userId, transaction),
      select: TRANSACTION_FIELDS,
    });
    return toTransactionRecord(row);
  }

  async createWithId(
    userId: string,
    id: string,
    transaction: NewTransaction,
  ): Promise<TransactionRecord | undefined> {
    try {
      const row = await this.prisma.transaction.create({
        data: { ...toTransactionRow(userId, transaction), id },
        select: TRANSACTION_FIELDS,
      });
      return toTransactionRecord(row);
    } catch (error) {
      // A manual entry has no recurring rule, so the ID is the only unique key it can clash on.
      if (isUniqueConstraintViolation(error)) return undefined;
      throw error;
    }
  }

  async update(
    userId: string,
    transactionId: string,
    changes: TransactionChanges,
  ): Promise<TransactionRecord | null> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id: transactionId, userId, deletedAt: null },
      data: toTransactionData(changes),
    });
    return count === 0 ? null : this.findById(userId, transactionId);
  }

  async softDelete(userId: string, transactionId: string, at: Date): Promise<boolean> {
    const { count } = await this.prisma.transaction.updateMany({
      where: { id: transactionId, userId, deletedAt: null },
      data: { deletedAt: at },
    });
    return count > 0;
  }

  async totalsByCurrencyAndType(userId: string, range: DateRange): Promise<TransactionTotal[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["currency", "type"],
      where: { userId, deletedAt: null, ...rangeFilter(range) },
      _sum: { amountMinor: true },
    });
    return groups.map((group) => ({
      currency: group.currency,
      type: group.type,
      amountMinor: group._sum.amountMinor ?? 0n,
    }));
  }

  async dailyTotals(userId: string, range: DateRange, currency: string): Promise<DailyTotal[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["date", "type"],
      where: { userId, deletedAt: null, currency, ...rangeFilter(range) },
      _sum: { amountMinor: true },
    });
    return groups.map((group) => ({
      date: fromDateColumn(group.date),
      type: group.type,
      amountMinor: group._sum.amountMinor ?? 0n,
    }));
  }

  async expensesByCategory(
    userId: string,
    range: DateRange,
    currency: string,
  ): Promise<CategorySpendRow[]> {
    const groups = await this.prisma.transaction.groupBy({
      by: ["categoryId"],
      where: { userId, deletedAt: null, type: "EXPENSE", currency, ...rangeFilter(range) },
      _sum: { amountMinor: true },
    });
    const categoryIds = groups.flatMap((group) => (group.categoryId ? [group.categoryId] : []));
    const categories = await this.prisma.category.findMany({
      where: { userId, id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const namesById = new Map(categories.map((category) => [category.id, category.name]));
    return groups.map((group) => ({
      categoryId: group.categoryId,
      categoryName: group.categoryId ? (namesById.get(group.categoryId) ?? null) : null,
      amountMinor: group._sum.amountMinor ?? 0n,
    }));
  }
}
