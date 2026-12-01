import { ValidationError } from "../errors/app-errors.js";
import type { CategoryKind, CategoryRepository } from "../repositories/category.repository.js";

const CATEGORY_PATH = "/body/categoryId";

const KIND_LABELS: Record<CategoryKind, string> = {
  ACTIVITY: "activity",
  EXPENSE: "expense",
  INCOME: "income",
};

/**
 * A category used on an item must be the caller's own and of the right kind. Another user's
 * category, a missing one and one of another kind all get the same 400, so IDs reveal nothing.
 */
export async function assertCategoryOfKind(
  categories: CategoryRepository,
  userId: string,
  categoryId: string,
  kind: CategoryKind,
): Promise<void> {
  const category = await categories.findById(userId, categoryId);
  if (category?.kind === kind) return;
  const message = `Choose one of your ${KIND_LABELS[kind]} categories`;
  throw new ValidationError(message, [{ path: CATEGORY_PATH, message }]);
}
