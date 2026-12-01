import type { components, operations } from "@meridian/contract";
import type { Request } from "express";

export type Schemas = components["schemas"];

type JsonRequestBody<Operation extends keyof operations> = operations[Operation] extends {
  requestBody: { content: { "application/json": infer Body } };
}
  ? Body
  : never;

/**
 * The request body typed from the contract. This is the single place we assert the body's type:
 * express-openapi-validator has already checked it against the same contract before any handler runs.
 */
export function getContractBody<Operation extends keyof operations>(
  req: Request,
): JsonRequestBody<Operation> {
  return req.body as JsonRequestBody<Operation>;
}
