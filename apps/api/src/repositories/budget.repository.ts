import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { ConflictError } from "../errors/app-errors.js";
import { toSafeAmount } from "../lib/money-amount.js";

export interface BudgetRecord {
  id: string;
  categoryId: string;
  amountMinor: number;
  currency: string;
  createdAt: Date;
  updatedAt: Date;
}

/** A budget with its category's name, for the monthly list. */
export interface NamedBudgetRecord extends BudgetRecord {
  categoryName: string;
}

export interface NewBudget {
  categoryId: string;
  amountMinor: number;
  currency: string;
}

export interface BudgetRepository {
  /** Every budget of the user, sorted by category name. */
  listWithCategoryNames(userId: string): Promise<NamedBudgetRecord[]>;
  /** Throws ConflictError when the category already has a budget. */
  create(userId: string, budget: NewBudget): Promise<BudgetRecord>;
  /** Returns null when the budget does not exist for this user. */
  updateAmount(userId: string, budgetId: string, amountMinor: number): Promise<BudgetRecord | null>;
  /** Returns false when the budget does not exist for this user. */
  delete(userId: string, budgetId: string): Promise<boolean>;
}

const BUDGET_FIELDS = {
  id: true,
  categoryId: true,
  amountMinor: true,
  currency: true,
  createdAt: true,
  updatedAt: true,
} as const;

interface BudgetRow extends Omit<BudgetRecord, "amountMinor"> {
  amountMinor: bigint;
}

function toBudgetRecord(row: BudgetRow): BudgetRecord {
  return { ...row, amountMinor: toSafeAmount(row.amountMinor) };
}

export class PrismaBudgetRepository implements BudgetRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listWithCategoryNames(userId: string): Promise<NamedBudgetRecord[]> {
    const rows = await this.prisma.budget.findMany({
      where: { userId },
      orderBy: [{ category: { name: "asc" } }, { id: "asc" }],
      select: { ...BUDGET_FIELDS, category: { select: { name: true } } },
    });
    return rows.map(({ category, ...row }) => ({
      ...toBudgetRecord(row),
      categoryName: category.name,
    }));
  }

  async create(userId: string, budget: NewBudget): Promise<BudgetRecord> {
    try {
      const row = await this.prisma.budget.create({
        data: { ...budget, userId, amountMinor: BigInt(budget.amountMinor) },
        select: BUDGET_FIELDS,
      });
      return toBudgetRecord(row);
    } catch (error) {
      if (isUniqueConstraintViolation(error)) {
        throw new ConflictError("This category already has a budget", { cause: error });
      }
      throw error;
    }
  }

  async updateAmount(
    userId: string,
    budgetId: string,
    amountMinor: number,
  ): Promise<BudgetRecord | null> {
    const { count } = await this.prisma.budget.updateMany({
      where: { id: budgetId, userId },
      data: { amountMinor: BigInt(amountMinor) },
    });
    if (count === 0) return null;
    const row = await this.prisma.budget.findFirst({
      where: { id: budgetId, userId },
      select: BUDGET_FIELDS,
    });
    return row ? toBudgetRecord(row) : null;
  }

  async delete(userId: string, budgetId: string): Promise<boolean> {
    const { count } = await this.prisma.budget.deleteMany({ where: { id: budgetId, userId } });
    return count > 0;
  }
}
