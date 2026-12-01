import type { Schemas } from "../http/contract-types.js";
import type { CategoryRecord } from "../repositories/category.repository.js";

export function toCategoryResponse(category: CategoryRecord): Schemas["Category"] {
  return {
    id: category.id,
    kind: category.kind,
    name: category.name,
    color: category.color,
    createdAt: category.createdAt.toISOString(),
    updatedAt: category.updatedAt.toISOString(),
  };
}
