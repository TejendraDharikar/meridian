import type { Response } from "supertest";
import type { Schemas } from "../../src/http/contract-types.js";

/**
 * A response body typed from the contract. Test apps run with response validation on, so the body
 * has already been checked against this schema; this is the one place tests assert its type.
 */
export function readBody<Name extends keyof Schemas>(
  response: Response,
  schema: Name,
): Schemas[Name] {
  const body: unknown = response.body;
  if (typeof body !== "object" || body === null) {
    throw new Error(`Expected a ${schema} body, got ${typeof body}`);
  }
  return body as Schemas[Name];
}
