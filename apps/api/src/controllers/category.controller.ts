import type { Request, Response } from "express";
import type { Schemas } from "../http/contract-types.js";
import { getContractBody } from "../http/contract-types.js";
import { readPageRequest } from "../http/pagination.js";
import { readOptionalQueryString, readPathParam } from "../http/query-params.js";
import { getAuthenticatedUserId } from "../middleware/require-auth.js";
import type { CategoryKind } from "../repositories/category.repository.js";
import type { CategoryService } from "../services/category.service.js";
import { toCategoryResponse } from "./category-response.js";

const HTTP_CREATED = 201;
const HTTP_NO_CONTENT = 204;
const CATEGORY_KINDS: readonly CategoryKind[] = ["ACTIVITY", "EXPENSE", "INCOME"];

type Handler = (req: Request, res: Response) => Promise<void>;

export interface CategoryController {
  list: Handler;
  create: Handler;
  update: Handler;
  remove: Handler;
}

function isCategoryKind(value: string): value is CategoryKind {
  return CATEGORY_KINDS.some((kind) => kind === value);
}

function readKindFilter(req: Request): CategoryKind | undefined {
  const kind = readOptionalQueryString(req, "kind");
  return kind !== undefined && isCategoryKind(kind) ? kind : undefined;
}

export function createCategoryController(service: CategoryService): CategoryController {
  return {
    list: async (req, res) => {
      const page = await service.list(getAuthenticatedUserId(req), {
        kind: readKindFilter(req),
        ...readPageRequest(req),
      });
      const body: Schemas["CategoryPage"] = {
        items: page.items.map(toCategoryResponse),
        nextCursor: page.nextCursor,
      };
      res.json(body);
    },

    create: async (req, res) => {
      const input = getContractBody<"createCategory">(req);
      const category = await service.create(getAuthenticatedUserId(req), input);
      res.status(HTTP_CREATED).json(toCategoryResponse(category));
    },

    update: async (req, res) => {
      const changes = getContractBody<"updateCategory">(req);
      const category = await service.update(
        getAuthenticatedUserId(req),
        readPathParam(req, "categoryId"),
        changes,
      );
      res.json(toCategoryResponse(category));
    },

    remove: async (req, res) => {
      await service.delete(getAuthenticatedUserId(req), readPathParam(req, "categoryId"));
      res.status(HTTP_NO_CONTENT).end();
    },
  };
}
