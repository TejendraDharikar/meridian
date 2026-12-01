import { NotFoundError } from "../errors/app-errors.js";
import { decodeCursor, type Page, toPage } from "../lib/cursor.js";
import type {
  CategoryChanges,
  CategoryKind,
  CategoryPosition,
  CategoryRecord,
  CategoryRepository,
} from "../repositories/category.repository.js";
import { DEFAULT_CATEGORIES, DEFAULT_CATEGORY_COLOR } from "./default-categories.js";
import { requireNonBlank } from "./text-rules.js";

const CURSOR_KEY_COUNT = 2;
const NAME_PATH = "/body/name";
const NAME_LABEL = "Name";

export interface CategoryListInput {
  kind?: CategoryKind | undefined;
  cursor?: string | undefined;
  limit: number;
}

export interface CategoryInput {
  kind: CategoryKind;
  name: string;
  color?: string | undefined;
}

function decodeCategoryCursor(cursor: string | undefined): CategoryPosition | undefined {
  if (cursor === undefined) return undefined;
  const [name = "", id = ""] = decodeCursor(cursor, CURSOR_KEY_COUNT);
  return { name, id };
}

function categoryNotFound(): NotFoundError {
  return new NotFoundError("Category not found");
}

export class CategoryService {
  constructor(private readonly categories: CategoryRepository) {}

  /** One page of the user's categories, sorted by name. */
  async list(userId: string, input: CategoryListInput): Promise<Page<CategoryRecord>> {
    const rows = await this.categories.list(userId, {
      kind: input.kind,
      after: decodeCategoryCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (category) => [category.name, category.id]);
  }

  async create(userId: string, input: CategoryInput): Promise<CategoryRecord> {
    return await this.categories.create(userId, {
      kind: input.kind,
      name: requireNonBlank(input.name, NAME_PATH, NAME_LABEL),
      color: input.color ?? DEFAULT_CATEGORY_COLOR,
    });
  }

  async update(
    userId: string,
    categoryId: string,
    changes: CategoryChanges,
  ): Promise<CategoryRecord> {
    const trimmed =
      changes.name === undefined
        ? changes
        : { ...changes, name: requireNonBlank(changes.name, NAME_PATH, NAME_LABEL) };
    const updated = await this.categories.update(userId, categoryId, trimmed);
    if (!updated) throw categoryNotFound();
    return updated;
  }

  /** Items that used the category keep existing and become uncategorised. */
  async delete(userId: string, categoryId: string): Promise<void> {
    if (!(await this.categories.delete(userId, categoryId))) throw categoryNotFound();
  }

  /** Gives a new account its starter categories. Safe to call more than once. */
  createDefaults(userId: string): Promise<void> {
    return this.categories.createMany(userId, DEFAULT_CATEGORIES);
  }
}
