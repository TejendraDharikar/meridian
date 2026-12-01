import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { type CalendarMonth, monthRange } from "../lib/calendar-date.js";
import { isValidCurrency } from "../lib/locale-validation.js";
import { toSafeAmount } from "../lib/money-amount.js";
import type {
  BudgetRecord,
  BudgetRepository,
  NamedBudgetRecord,
} from "../repositories/budget.repository.js";
import type { CategoryRepository } from "../repositories/category.repository.js";
import type { TransactionRepository } from "../repositories/transaction.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { type BudgetStatus, deriveBudgetStatus } from "./budget-status.js";
import { assertCategoryOfKind } from "./category-rules.js";
import { requireSessionUser } from "./session-user.js";

export interface BudgetProgress {
  id: string;
  categoryId: string;
  categoryName: string;
  amountMinor: number;
  currency: string;
  spentMinor: number;
  remainingMinor: number;
  status: BudgetStatus;
}

export interface BudgetMonth {
  month: CalendarMonth;
  /** Sorted by category name. */
  items: BudgetProgress[];
}

export interface CreateBudgetInput {
  categoryId: string;
  amountMinor: number;
  currency?: string | undefined;
}

export interface BudgetServiceDependencies {
  budgets: BudgetRepository;
  categories: CategoryRepository;
  transactions: TransactionRepository;
  users: UserRepository;
}

/** Spending keyed by category and currency, since a budget only counts its own currency. */
type SpendingByCategory = Map<string, bigint>;

function spendingKey(categoryId: string, currency: string): string {
  return `${categoryId}:${currency}`;
}

function toProgress(budget: NamedBudgetRecord, spending: SpendingByCategory): BudgetProgress {
  const spent = spending.get(spendingKey(budget.categoryId, budget.currency)) ?? 0n;
  const limit = BigInt(budget.amountMinor);
  return {
    id: budget.id,
    categoryId: budget.categoryId,
    categoryName: budget.categoryName,
    amountMinor: budget.amountMinor,
    currency: budget.currency,
    spentMinor: toSafeAmount(spent),
    remainingMinor: toSafeAmount(limit - spent),
    status: deriveBudgetStatus(spent, limit),
  };
}

function budgetNotFound(): NotFoundError {
  return new NotFoundError("Budget not found");
}

/** Monthly spending limits per expense category (ADR 0018). */
export class BudgetService {
  constructor(private readonly deps: BudgetServiceDependencies) {}

  /** Every budget with what was spent against it in the month. */
  async listForMonth(userId: string, month: CalendarMonth): Promise<BudgetMonth> {
    const budgets = await this.deps.budgets.listWithCategoryNames(userId);
    const spending = await this.getSpendingByCategory(userId, month, budgets);
    return { month, items: budgets.map((budget) => toProgress(budget, spending)) };
  }

  /** Sets a limit for an expense category, in the user's currency unless another is given. */
  async create(userId: string, input: CreateBudgetInput): Promise<BudgetRecord> {
    const currency = input.currency ?? (await requireSessionUser(this.deps.users, userId)).currency;
    if (!isValidCurrency(currency)) {
      throw new ValidationError("Unknown currency", [
        { path: "/body/currency", message: "must be an ISO 4217 currency code" },
      ]);
    }
    await assertCategoryOfKind(this.deps.categories, userId, input.categoryId, "EXPENSE");
    return this.deps.budgets.create(userId, {
      categoryId: input.categoryId,
      amountMinor: input.amountMinor,
      currency,
    });
  }

  async updateAmount(userId: string, budgetId: string, amountMinor: number): Promise<BudgetRecord> {
    const budget = await this.deps.budgets.updateAmount(userId, budgetId, amountMinor);
    if (!budget) throw budgetNotFound();
    return budget;
  }

  async delete(userId: string, budgetId: string): Promise<void> {
    if (!(await this.deps.budgets.delete(userId, budgetId))) throw budgetNotFound();
  }

  /** One spending query per currency in use; almost always just the account currency. */
  private async getSpendingByCategory(
    userId: string,
    month: CalendarMonth,
    budgets: readonly NamedBudgetRecord[],
  ): Promise<SpendingByCategory> {
    const spending: SpendingByCategory = new Map();
    const currencies = new Set(budgets.map((budget) => budget.currency));
    for (const currency of currencies) {
      const rows = await this.deps.transactions.expensesByCategory(
        userId,
        monthRange(month),
        currency,
      );
      for (const row of rows) {
        if (row.categoryId) spending.set(spendingKey(row.categoryId, currency), row.amountMinor);
      }
    }
    return spending;
  }
}
