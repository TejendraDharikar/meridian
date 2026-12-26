import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import type { CalendarDate } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { decodeCursor, invalidCursorError, type Page, toPage } from "../lib/cursor.js";
import { isValidCurrency } from "../lib/locale-validation.js";
import type { CategoryRepository } from "../repositories/category.repository.js";
import type {
  NewTransaction,
  TransactionChanges,
  TransactionPosition,
  TransactionRecord,
  TransactionRepository,
  TransactionType,
} from "../repositories/transaction.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { assertCategoryOfKind } from "./category-rules.js";
import { createOnce, type CreateResult } from "./create-once.js";
import { requireCalendarDate } from "./date-rules.js";
import { requireSessionUser } from "./session-user.js";

const CURSOR_KEY_COUNT = 3;
const BODY_DATE_PATH = "/body/date";
const CURRENCY_PATH = "/body/currency";

export interface TransactionListInput {
  from?: CalendarDate | undefined;
  to?: CalendarDate | undefined;
  type?: TransactionType | undefined;
  categoryId?: string | undefined;
  cursor?: string | undefined;
  limit: number;
}

export interface CreateTransactionInput {
  /** A device-made UUID v7, so a retried save is not saved twice (ADR 0025). */
  id?: string | undefined;
  type: TransactionType;
  amountMinor: number;
  currency?: string | undefined;
  date: CalendarDate;
  categoryId?: string | undefined;
  note?: string | undefined;
}

export interface UpdateTransactionInput {
  type?: TransactionType | undefined;
  amountMinor?: number | undefined;
  currency?: string | undefined;
  date?: CalendarDate | undefined;
  /** Null removes the category; undefined leaves it unchanged. */
  categoryId?: string | null | undefined;
  /** Null removes the note; undefined leaves it unchanged. */
  note?: string | null | undefined;
}

export interface TransactionServiceDependencies {
  transactions: TransactionRepository;
  categories: CategoryRepository;
  users: UserRepository;
  clock: Clock;
}

function decodeTransactionCursor(cursor: string | undefined): TransactionPosition | undefined {
  if (cursor === undefined) return undefined;
  const [date = "", createdAt = "", id = ""] = decodeCursor(cursor, CURSOR_KEY_COUNT);
  const position = { date, createdAt: new Date(createdAt), id };
  if (Number.isNaN(position.createdAt.getTime())) throw invalidCursorError();
  requireCalendarDate(date, "/query/cursor");
  return position;
}

/** A blank note is no note. */
function normalizeNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function requireKnownCurrency(currency: string): string {
  if (!isValidCurrency(currency)) {
    throw new ValidationError("Unknown currency", [
      { path: CURRENCY_PATH, message: "must be an ISO 4217 currency code" },
    ]);
  }
  return currency;
}

function transactionNotFound(): NotFoundError {
  return new NotFoundError("Transaction not found");
}

export class TransactionService {
  constructor(private readonly deps: TransactionServiceDependencies) {}

  /** One page of transactions, newest first, optionally limited to a date range, type or category. */
  async list(userId: string, input: TransactionListInput): Promise<Page<TransactionRecord>> {
    const from =
      input.from === undefined ? undefined : requireCalendarDate(input.from, "/query/from");
    const to = input.to === undefined ? undefined : requireCalendarDate(input.to, "/query/to");
    if (from !== undefined && to !== undefined && from > to) {
      throw new ValidationError("The range ends before it starts", [
        { path: "/query/from", message: "must be on or before `to`" },
      ]);
    }
    const rows = await this.deps.transactions.list(userId, {
      from,
      to,
      type: input.type,
      categoryId: input.categoryId,
      after: decodeTransactionCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (transaction) => [
      transaction.date,
      transaction.createdAt.toISOString(),
      transaction.id,
    ]);
  }

  /**
   * Records an expense or income in the user's currency unless another is given, once per
   * device-made ID: a retry gets the saved one back, and a deleted one stays deleted.
   */
  async create(
    userId: string,
    input: CreateTransactionInput,
  ): Promise<CreateResult<TransactionRecord>> {
    const { transactions } = this.deps;
    return createOnce(input.id, {
      findSaved: (id) => transactions.findById(userId, id),
      create: async () => transactions.create(userId, await this.toNewTransaction(userId, input)),
      createWithId: async (id) =>
        transactions.createWithId(userId, id, await this.toNewTransaction(userId, input)),
    });
  }

  private async toNewTransaction(
    userId: string,
    input: CreateTransactionInput,
  ): Promise<NewTransaction> {
    const date = requireCalendarDate(input.date, BODY_DATE_PATH);
    const currency = requireKnownCurrency(
      input.currency ?? (await requireSessionUser(this.deps.users, userId)).currency,
    );
    if (input.categoryId !== undefined) {
      await assertCategoryOfKind(this.deps.categories, userId, input.categoryId, input.type);
    }
    return {
      type: input.type,
      amountMinor: input.amountMinor,
      currency,
      date,
      categoryId: input.categoryId ?? null,
      note: normalizeNote(input.note),
    };
  }

  async update(
    userId: string,
    transactionId: string,
    input: UpdateTransactionInput,
  ): Promise<TransactionRecord> {
    const existing = await this.deps.transactions.findById(userId, transactionId);
    if (!existing) throw transactionNotFound();
    await this.assertCategoryFitsType(userId, existing, input);

    const updated = await this.deps.transactions.update(
      userId,
      transactionId,
      this.buildChanges(input),
    );
    if (!updated) throw transactionNotFound();
    return updated;
  }

  /** Soft delete: the row stays for history but disappears from every list and total. */
  async delete(userId: string, transactionId: string): Promise<void> {
    const deleted = await this.deps.transactions.softDelete(
      userId,
      transactionId,
      this.deps.clock.now(),
    );
    if (!deleted) throw transactionNotFound();
  }

  /**
   * Checks the category that will apply after the edit against the type that will apply. Changing
   * only the type of a categorised transaction is refused rather than silently dropping the category.
   */
  private async assertCategoryFitsType(
    userId: string,
    existing: TransactionRecord,
    input: UpdateTransactionInput,
  ): Promise<void> {
    const type = input.type ?? existing.type;
    const categoryId = input.categoryId === undefined ? existing.categoryId : input.categoryId;
    const isCheckNeeded = input.categoryId !== undefined || type !== existing.type;
    if (categoryId !== null && isCheckNeeded) {
      await assertCategoryOfKind(this.deps.categories, userId, categoryId, type);
    }
  }

  private buildChanges(input: UpdateTransactionInput): TransactionChanges {
    const changes: TransactionChanges = {};
    if (input.type !== undefined) changes.type = input.type;
    if (input.amountMinor !== undefined) changes.amountMinor = input.amountMinor;
    if (input.currency !== undefined) changes.currency = requireKnownCurrency(input.currency);
    if (input.date !== undefined) changes.date = requireCalendarDate(input.date, BODY_DATE_PATH);
    if (input.categoryId !== undefined) changes.categoryId = input.categoryId;
    if (input.note !== undefined) changes.note = normalizeNote(input.note);
    return changes;
  }
}
