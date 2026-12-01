import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { isValidCurrency } from "../lib/locale-validation.js";
import type { CategoryRepository } from "../repositories/category.repository.js";
import type {
  RecurringChanges,
  RecurringRecord,
  RecurringRepository,
} from "../repositories/recurring-transaction.repository.js";
import type { TransactionType } from "../repositories/transaction.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { assertCategoryOfKind } from "./category-rules.js";
import { requireCalendarDate } from "./date-rules.js";
import {
  deriveRecurringStatus,
  dueRepeats,
  firstRepeatFrom,
  type RecurrenceFrequency,
  type RecurringStatus,
} from "./recurrence.js";
import { requireSessionUser } from "./session-user.js";

export interface RecurringTransactionView extends RecurringRecord {
  status: RecurringStatus;
}

export interface CreateRecurringInput {
  type: TransactionType;
  amountMinor: number;
  currency?: string | undefined;
  categoryId?: string | undefined;
  note?: string | undefined;
  frequency: RecurrenceFrequency;
  startDate: CalendarDate;
  endDate?: CalendarDate | undefined;
}

export interface UpdateRecurringInput {
  type?: TransactionType | undefined;
  amountMinor?: number | undefined;
  /** Null removes it; undefined leaves it unchanged. */
  categoryId?: string | null | undefined;
  note?: string | null | undefined;
  endDate?: CalendarDate | null | undefined;
}

export interface RecurringServiceDependencies {
  rules: RecurringRepository;
  categories: CategoryRepository;
  users: UserRepository;
  clock: Clock;
}

const STATUS_ORDER: Record<RecurringStatus, number> = { ACTIVE: 0, PAUSED: 1, ENDED: 2 };

function toView(rule: RecurringRecord): RecurringTransactionView {
  return { ...rule, status: deriveRecurringStatus(rule) };
}

/** Active and paused rules by next date, then ended ones. */
function byStatusThenNextDate(a: RecurringTransactionView, b: RecurringTransactionView): number {
  return STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.nextDate.localeCompare(b.nextDate);
}

/** A blank note is no note. */
function normalizeNote(note: string | null | undefined): string | null {
  const trimmed = note?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function assertEndNotBeforeStart(startDate: CalendarDate, endDate: CalendarDate | null): void {
  if (endDate !== null && endDate < startDate) {
    throw new ValidationError("The end date is before the start date", [
      { path: "/body/endDate", message: "must be on or after the start date" },
    ]);
  }
}

function ruleNotFound(): NotFoundError {
  return new NotFoundError("Recurring transaction not found");
}

/**
 * Repeating expenses and income (ADR 0021). Repeats are recorded when `applyDue` runs, which the
 * web app calls when Money opens, because the API host sleeps and cannot run a timer.
 */
export class RecurringTransactionService {
  constructor(private readonly deps: RecurringServiceDependencies) {}

  async list(userId: string): Promise<RecurringTransactionView[]> {
    const rules = await this.deps.rules.list(userId);
    return rules.map(toView).sort(byStatusThenNextDate);
  }

  /** Adds a rule. Nothing is recorded until the next apply, which fills in a past start date. */
  async create(userId: string, input: CreateRecurringInput): Promise<RecurringTransactionView> {
    const startDate = requireCalendarDate(input.startDate, "/body/startDate");
    const endDate =
      input.endDate === undefined ? null : requireCalendarDate(input.endDate, "/body/endDate");
    assertEndNotBeforeStart(startDate, endDate);
    const currency = input.currency ?? (await requireSessionUser(this.deps.users, userId)).currency;
    if (!isValidCurrency(currency)) {
      throw new ValidationError("Unknown currency", [
        { path: "/body/currency", message: "must be an ISO 4217 currency code" },
      ]);
    }
    if (input.categoryId !== undefined) {
      await assertCategoryOfKind(this.deps.categories, userId, input.categoryId, input.type);
    }
    const rule = await this.deps.rules.create(userId, {
      type: input.type,
      amountMinor: input.amountMinor,
      currency,
      categoryId: input.categoryId ?? null,
      note: normalizeNote(input.note),
      frequency: input.frequency,
      startDate,
      endDate,
      nextDate: startDate,
    });
    return toView(rule);
  }

  /** Changes what future repeats record. Transactions already recorded stay as they are. */
  async update(
    userId: string,
    id: string,
    input: UpdateRecurringInput,
  ): Promise<RecurringTransactionView> {
    const existing = await this.requireRule(userId, id);
    await this.assertCategoryFitsType(userId, existing, input);
    const changes: RecurringChanges = {};
    if (input.type !== undefined) changes.type = input.type;
    if (input.amountMinor !== undefined) changes.amountMinor = input.amountMinor;
    if (input.categoryId !== undefined) changes.categoryId = input.categoryId;
    if (input.note !== undefined) changes.note = normalizeNote(input.note);
    if (input.endDate !== undefined) {
      changes.endDate =
        input.endDate === null ? null : requireCalendarDate(input.endDate, "/body/endDate");
      assertEndNotBeforeStart(existing.startDate, changes.endDate);
    }
    return this.save(userId, id, changes);
  }

  async delete(userId: string, id: string): Promise<void> {
    if (!(await this.deps.rules.delete(userId, id))) throw ruleNotFound();
  }

  async pause(userId: string, id: string): Promise<RecurringTransactionView> {
    const rule = await this.requireRule(userId, id);
    if (rule.pausedAt) return toView(rule);
    return this.save(userId, id, { pausedAt: this.deps.clock.now() });
  }

  /** Resumes from today: repeats that fell due while paused are skipped, not filled in. */
  async resume(userId: string, id: string): Promise<RecurringTransactionView> {
    const rule = await this.requireRule(userId, id);
    if (!rule.pausedAt) return toView(rule);
    const today = await this.today(userId);
    return this.save(userId, id, {
      pausedAt: null,
      nextDate: firstRepeatFrom(rule.nextDate, rule, today),
    });
  }

  /** Records every repeat due up to today in the user's time zone. Returns how many were recorded. */
  async applyDue(userId: string): Promise<number> {
    const today = await this.today(userId);
    const rules = await this.deps.rules.listDue(userId, today);
    let recorded = 0;
    for (const rule of rules) {
      const due = dueRepeats(rule.nextDate, rule, today, rule.endDate);
      if (due.nextDate === rule.nextDate) continue;
      recorded += await this.deps.rules.recordRepeats(userId, rule, due.dates, due.nextDate);
    }
    return recorded;
  }

  private async today(userId: string): Promise<CalendarDate> {
    const user = await requireSessionUser(this.deps.users, userId);
    return todayInTimeZone(user.timeZone, this.deps.clock.now());
  }

  private async requireRule(userId: string, id: string): Promise<RecurringRecord> {
    const rule = await this.deps.rules.findById(userId, id);
    if (!rule) throw ruleNotFound();
    return rule;
  }

  private async save(
    userId: string,
    id: string,
    changes: RecurringChanges,
  ): Promise<RecurringTransactionView> {
    const updated = await this.deps.rules.update(userId, id, changes);
    if (!updated) throw ruleNotFound();
    return toView(updated);
  }

  /** Same rule as transactions: a type change that leaves a category of the old kind is refused. */
  private async assertCategoryFitsType(
    userId: string,
    existing: RecurringRecord,
    input: UpdateRecurringInput,
  ): Promise<void> {
    const type = input.type ?? existing.type;
    const categoryId = input.categoryId === undefined ? existing.categoryId : input.categoryId;
    const isCheckNeeded = input.categoryId !== undefined || type !== existing.type;
    if (categoryId !== null && isCheckNeeded) {
      await assertCategoryOfKind(this.deps.categories, userId, categoryId, type);
    }
  }
}
