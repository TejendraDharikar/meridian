import type { Request } from "express";
import { readOptionalQueryInteger, readOptionalQueryString } from "./query-params.js";

/** Matches the `Limit` parameter default in the contract. */
export const DEFAULT_PAGE_LIMIT = 50;

export interface PageRequest {
  cursor?: string | undefined;
  limit: number;
}

/** The `cursor` and `limit` query parameters shared by every list endpoint. */
export function readPageRequest(req: Request): PageRequest {
  return {
    cursor: readOptionalQueryString(req, "cursor"),
    limit: readOptionalQueryInteger(req, "limit") ?? DEFAULT_PAGE_LIMIT,
  };
}
