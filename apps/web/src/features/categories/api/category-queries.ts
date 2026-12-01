import type { ApiClient } from "@/lib/api-client";
import type { CategoryKind } from "../types";

/** The contract's maximum page size. People keep a handful of categories, so one page holds them all. */
export const CATEGORY_PAGE_LIMIT = 100;

/** Query-key factory for categories. Every category query and cache update goes through here. */
export const categoryQueries = {
  all: () => ["get", "/v1/categories"] as const,
  byKind: (api: ApiClient, kind: CategoryKind) =>
    api.queryHooks.queryOptions("get", "/v1/categories", {
      params: { query: { kind, limit: CATEGORY_PAGE_LIMIT } },
    }),
};
