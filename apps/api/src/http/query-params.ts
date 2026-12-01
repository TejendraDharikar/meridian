import type { Request } from "express";

/**
 * Typed reads of query parameters. express-openapi-validator has already checked them against
 * the contract (and coerced numbers); these helpers only narrow `unknown` without casting.
 */
export function readOptionalQueryString(req: Request, name: string): string | undefined {
  const value: unknown = req.query[name];
  return typeof value === "string" ? value : undefined;
}

/** A required query parameter. The contract guarantees it is present. */
export function readQueryString(req: Request, name: string): string {
  const value = readOptionalQueryString(req, name);
  if (value === undefined) throw new TypeError(`Query parameter ${name} is missing`);
  return value;
}

export function readOptionalQueryInteger(req: Request, name: string): number | undefined {
  const value: unknown = req.query[name];
  if (typeof value === "number") return value;
  if (typeof value === "string" && /^\d+$/.test(value)) return Number(value);
  return undefined;
}

/** A path parameter declared in the route, such as `:activityId`. */
export function readPathParam(req: Request, name: string): string {
  const value: unknown = req.params[name];
  if (typeof value !== "string") throw new TypeError(`Path parameter ${name} is missing`);
  return value;
}
