import type { PrismaClient } from "../db/prisma-client.js";
import type { RecurrenceFrequency, TransactionType } from "../generated/prisma/enums.js";
import { type CalendarDate, fromDateColumn, toDateColumn } from "../lib/calendar-date.js";
import { toSafeAmount } from "../lib/money-amount.js";

export interface RecurringRecord {
  id: string;
  type: TransactionType;
  amountMinor: number;
  currency: string;
  categoryId: string | null;
  note: string | null;
  frequency: RecurrenceFrequency;
  startDate: CalendarDate;
  endDate: CalendarDate | null;
  nextDate: CalendarDate;
  pausedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewRecurring = Omit<RecurringRecord, "id" | "pausedAt" | "createdAt" | "updatedAt">;

export type RecurringChanges = Partial<
  Pick<
    RecurringRecord,
    "type" | "amountMinor" | "categoryId" | "note" | "endDate" | "nextDate" | "pausedAt"
  >
>;

export interface RecurringRepository {
  list(userId: string): Promise<RecurringRecord[]>;
  findById(userId: string, id: string): Promise<RecurringRecord | null>;
  /** Unpaused rules whose next repeat is on or before `today`. Ended rules may be included. */
  listDue(userId: string, today: CalendarDate): Promise<RecurringRecord[]>;
  create(userId: string, rule: NewRecurring): Promise<RecurringRecord>;
  /** Returns null when the rule does not exist for this user. */
  update(userId: string, id: string, changes: RecurringChanges): Promise<RecurringRecord | null>;
  /** Returns false when the rule does not exist for this user. */
  delete(userId: string, id: string): Promise<boolean>;
  /**
   * Records a transaction for each date and moves the rule's next date on, together. A date the
   * rule already recorded is skipped, so two applies at once never duplicate. Returns how many
   * transactions were recorded.
   */
  recordRepeats(
    userId: string,
    rule: RecurringRecord,
    dates: readonly CalendarDate[],
    nextDate: CalendarDate,
  ): Promise<number>;
}

const RECURRING_FIELDS = {
  id: true,
  type: true,
  amountMinor: true,
  currency: true,
  categoryId: true,
  note: true,
  frequency: true,
  startDate: true,
  endDate: true,
  nextDate: true,
  pausedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface RecurringRow extends Omit<
  RecurringRecord,
  "amountMinor" | "startDate" | "endDate" | "nextDate"
> {
  amountMinor: bigint;
  startDate: Date;
  endDate: Date | null;
  nextDate: Date;
}

function toRecurringRecord(row: RecurringRow): RecurringRecord {
  return {
    ...row,
    amountMinor: toSafeAmount(row.amountMinor),
    startDate: fromDateColumn(row.startDate),
    endDate: row.endDate ? fromDateColumn(row.endDate) : null,
    nextDate: fromDateColumn(row.nextDate),
  };
}

function toRecurringData(changes: RecurringChanges) {
  const { amountMinor, endDate, nextDate, ...rest } = changes;
  return {
    ...rest,
    ...(amountMinor === undefined ? {} : { amountMinor: BigInt(amountMinor) }),
    ...(endDate === undefined ? {} : { endDate: endDate === null ? null : toDateColumn(endDate) }),
    ...(nextDate === undefined ? {} : { nextDate: toDateColumn(nextDate) }),
  };
}

export class PrismaRecurringRepository implements RecurringRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string): Promise<RecurringRecord[]> {
    const rows = await this.prisma.recurringTransaction.findMany({
      where: { userId },
      orderBy: [{ nextDate: "asc" }, { id: "asc" }],
      select: RECURRING_FIELDS,
    });
    return rows.map(toRecurringRecord);
  }

  async findById(userId: string, id: string): Promise<RecurringRecord | null> {
    const row = await this.prisma.recurringTransaction.findFirst({
      where: { id, userId },
      select: RECURRING_FIELDS,
    });
    return row ? toRecurringRecord(row) : null;
  }

  async listDue(userId: string, today: CalendarDate): Promise<RecurringRecord[]> {
    const rows = await this.prisma.recurringTransaction.findMany({
      where: { userId, pausedAt: null, nextDate: { lte: toDateColumn(today) } },
      select: RECURRING_FIELDS,
    });
    return rows.map(toRecurringRecord);
  }

  async create(userId: string, rule: NewRecurring): Promise<RecurringRecord> {
    const row = await this.prisma.recurringTransaction.create({
      data: {
        ...rule,
        userId,
        amountMinor: BigInt(rule.amountMinor),
        startDate: toDateColumn(rule.startDate),
        endDate: rule.endDate ? toDateColumn(rule.endDate) : null,
        nextDate: toDateColumn(rule.nextDate),
      },
      select: RECURRING_FIELDS,
    });
    return toRecurringRecord(row);
  }

  async update(
    userId: string,
    id: string,
    changes: RecurringChanges,
  ): Promise<RecurringRecord | null> {
    const { count } = await this.prisma.recurringTransaction.updateMany({
      where: { id, userId },
      data: toRecurringData(changes),
    });
    return count === 0 ? null : this.findById(userId, id);
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.recurringTransaction.deleteMany({ where: { id, userId } });
    return count > 0;
  }

  async recordRepeats(
    userId: string,
    rule: RecurringRecord,
    dates: readonly CalendarDate[],
    nextDate: CalendarDate,
  ): Promise<number> {
    const [recorded] = await this.prisma.$transaction([
      this.prisma.transaction.createMany({
        data: dates.map((date) => ({
          userId,
          type: rule.type,
          amountMinor: BigInt(rule.amountMinor),
          currency: rule.currency,
          date: toDateColumn(date),
          categoryId: rule.categoryId,
          note: rule.note,
          recurringTransactionId: rule.id,
        })),
        skipDuplicates: true,
      }),
      // Only moves forward: a slower apply that read an older next date cannot move it back.
      this.prisma.recurringTransaction.updateMany({
        where: { id: rule.id, userId, nextDate: { lt: toDateColumn(nextDate) } },
        data: { nextDate: toDateColumn(nextDate) },
      }),
    ]);
    return recorded.count;
  }
}
