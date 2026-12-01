import { randomUUID } from "node:crypto";
import { ConflictError } from "../../../src/errors/app-errors.js";
import type {
  CategoryChanges,
  CategoryListQuery,
  CategoryRecord,
  CategoryRepository,
  NewCategory,
} from "../../../src/repositories/category.repository.js";

interface StoredCategory extends CategoryRecord {
  userId: string;
}

function compareByNameThenId(a: CategoryRecord, b: CategoryRecord): number {
  if (a.name !== b.name) return a.name < b.name ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

function withoutUserId(stored: StoredCategory): CategoryRecord {
  const { id, kind, name, color, createdAt, updatedAt } = stored;
  return { id, kind, name, color, createdAt, updatedAt };
}

export class InMemoryCategoryRepository implements CategoryRepository {
  readonly categories = new Map<string, StoredCategory>();

  list(userId: string, { kind, after, take }: CategoryListQuery): Promise<CategoryRecord[]> {
    const rows = [...this.categories.values()]
      .filter((category) => category.userId === userId)
      .filter((category) => !kind || category.kind === kind)
      .filter((category) => !after || compareByNameThenId(category, { ...category, ...after }) > 0)
      .sort(compareByNameThenId)
      .slice(0, take)
      .map(withoutUserId);
    return Promise.resolve(rows);
  }

  findById(userId: string, categoryId: string): Promise<CategoryRecord | null> {
    const category = this.categories.get(categoryId);
    return Promise.resolve(category?.userId === userId ? withoutUserId(category) : null);
  }

  create(userId: string, category: NewCategory): Promise<CategoryRecord> {
    if (this.hasDuplicate(userId, category.kind, category.name)) {
      return Promise.reject(new ConflictError("duplicate category"));
    }
    const now = new Date();
    const stored: StoredCategory = {
      id: randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
      ...category,
    };
    this.categories.set(stored.id, stored);
    return Promise.resolve(withoutUserId(stored));
  }

  async createMany(userId: string, categories: readonly NewCategory[]): Promise<void> {
    for (const category of categories) {
      if (!this.hasDuplicate(userId, category.kind, category.name)) {
        await this.create(userId, category);
      }
    }
  }

  update(
    userId: string,
    categoryId: string,
    changes: CategoryChanges,
  ): Promise<CategoryRecord | null> {
    const existing = this.categories.get(categoryId);
    if (existing?.userId !== userId) return Promise.resolve(null);
    if (
      changes.name !== undefined &&
      this.hasDuplicate(userId, existing.kind, changes.name, categoryId)
    ) {
      return Promise.reject(new ConflictError("duplicate category"));
    }
    const updated = { ...existing, ...changes, updatedAt: new Date() };
    this.categories.set(categoryId, updated);
    return Promise.resolve(withoutUserId(updated));
  }

  delete(userId: string, categoryId: string): Promise<boolean> {
    const existing = this.categories.get(categoryId);
    if (existing?.userId !== userId) return Promise.resolve(false);
    this.categories.delete(categoryId);
    return Promise.resolve(true);
  }

  private hasDuplicate(userId: string, kind: string, name: string, exceptId?: string): boolean {
    return [...this.categories.values()].some(
      (category) =>
        category.userId === userId &&
        category.kind === kind &&
        category.name === name &&
        category.id !== exceptId,
    );
  }
}
