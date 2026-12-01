import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { ConflictError } from "../errors/app-errors.js";
import type { CategoryKind } from "../generated/prisma/enums.js";

export type { CategoryKind };

export interface CategoryRecord {
  id: string;
  kind: CategoryKind;
  name: string;
  color: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewCategory {
  kind: CategoryKind;
  name: string;
  color: string;
}

export interface CategoryChanges {
  name?: string;
  color?: string;
}

/** Position in the name-then-id sort order; the next page starts after it. */
export interface CategoryPosition {
  name: string;
  id: string;
}

export interface CategoryListQuery {
  kind?: CategoryKind | undefined;
  after?: CategoryPosition | undefined;
  /** Rows to fetch; the service asks for one more than the page size. */
  take: number;
}

export interface CategoryRepository {
  list(userId: string, query: CategoryListQuery): Promise<CategoryRecord[]>;
  findById(userId: string, categoryId: string): Promise<CategoryRecord | null>;
  /** Throws ConflictError when the user already has a category of that kind and name. */
  create(userId: string, category: NewCategory): Promise<CategoryRecord>;
  /** Skips categories the user already has, so it is safe to run twice. */
  createMany(userId: string, categories: readonly NewCategory[]): Promise<void>;
  /** Returns null when the category does not exist for this user. Throws ConflictError on a duplicate name. */
  update(
    userId: string,
    categoryId: string,
    changes: CategoryChanges,
  ): Promise<CategoryRecord | null>;
  /** Returns false when the category does not exist for this user. */
  delete(userId: string, categoryId: string): Promise<boolean>;
}

const CATEGORY_FIELDS = {
  id: true,
  kind: true,
  name: true,
  color: true,
  createdAt: true,
  updatedAt: true,
} as const;

const SORT_ORDER = [{ name: "asc" }, { id: "asc" }] as const;

function duplicateNameError(cause: unknown): ConflictError {
  return new ConflictError("You already have a category with this name", { cause });
}

export class PrismaCategoryRepository implements CategoryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string, { kind, after, take }: CategoryListQuery): Promise<CategoryRecord[]> {
    return this.prisma.category.findMany({
      where: {
        userId,
        ...(kind ? { kind } : {}),
        ...(after
          ? { OR: [{ name: { gt: after.name } }, { name: after.name, id: { gt: after.id } }] }
          : {}),
      },
      orderBy: [...SORT_ORDER],
      take,
      select: CATEGORY_FIELDS,
    });
  }

  findById(userId: string, categoryId: string): Promise<CategoryRecord | null> {
    return this.prisma.category.findFirst({
      where: { id: categoryId, userId },
      select: CATEGORY_FIELDS,
    });
  }

  async create(userId: string, category: NewCategory): Promise<CategoryRecord> {
    try {
      return await this.prisma.category.create({
        data: { ...category, userId },
        select: CATEGORY_FIELDS,
      });
    } catch (error) {
      if (isUniqueConstraintViolation(error)) throw duplicateNameError(error);
      throw error;
    }
  }

  async createMany(userId: string, categories: readonly NewCategory[]): Promise<void> {
    await this.prisma.category.createMany({
      data: categories.map((category) => ({ ...category, userId })),
      skipDuplicates: true,
    });
  }

  async update(
    userId: string,
    categoryId: string,
    changes: CategoryChanges,
  ): Promise<CategoryRecord | null> {
    try {
      const { count } = await this.prisma.category.updateMany({
        where: { id: categoryId, userId },
        data: changes,
      });
      return count === 0 ? null : await this.findById(userId, categoryId);
    } catch (error) {
      if (isUniqueConstraintViolation(error)) throw duplicateNameError(error);
      throw error;
    }
  }

  async delete(userId: string, categoryId: string): Promise<boolean> {
    const { count } = await this.prisma.category.deleteMany({ where: { id: categoryId, userId } });
    return count > 0;
  }
}
