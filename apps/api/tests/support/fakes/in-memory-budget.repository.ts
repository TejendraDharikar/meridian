import { randomUUID } from "node:crypto";
import { ConflictError } from "../../../src/errors/app-errors.js";
import type {
  BudgetRecord,
  BudgetRepository,
  NamedBudgetRecord,
  NewBudget,
} from "../../../src/repositories/budget.repository.js";
import type { InMemoryCategoryRepository } from "./in-memory-category.repository.js";

interface StoredBudget {
  userId: string;
  record: BudgetRecord;
}

export class InMemoryBudgetRepository implements BudgetRepository {
  readonly budgets = new Map<string, StoredBudget>();

  constructor(private readonly categories: InMemoryCategoryRepository) {}

  async listWithCategoryNames(userId: string): Promise<NamedBudgetRecord[]> {
    const named: NamedBudgetRecord[] = [];
    for (const record of this.recordsFor(userId)) {
      const category = await this.categories.findById(userId, record.categoryId);
      // The database cascades a category delete to its budget; here a missing category hides it.
      if (category) named.push({ ...record, categoryName: category.name });
    }
    return named.sort((a, b) => a.categoryName.localeCompare(b.categoryName));
  }

  create(userId: string, budget: NewBudget): Promise<BudgetRecord> {
    const taken = [...this.budgets.values()].some(
      (stored) => stored.record.categoryId === budget.categoryId,
    );
    if (taken) return Promise.reject(new ConflictError("This category already has a budget"));
    const now = new Date();
    const record = { id: randomUUID(), createdAt: now, updatedAt: now, ...budget };
    this.budgets.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  updateAmount(
    userId: string,
    budgetId: string,
    amountMinor: number,
  ): Promise<BudgetRecord | null> {
    const stored = this.budgets.get(budgetId);
    if (stored?.userId !== userId) return Promise.resolve(null);
    const record = { ...stored.record, amountMinor, updatedAt: new Date() };
    this.budgets.set(budgetId, { userId, record });
    return Promise.resolve(record);
  }

  delete(userId: string, budgetId: string): Promise<boolean> {
    if (this.budgets.get(budgetId)?.userId !== userId) return Promise.resolve(false);
    this.budgets.delete(budgetId);
    return Promise.resolve(true);
  }

  private recordsFor(userId: string): BudgetRecord[] {
    return [...this.budgets.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record);
  }
}
