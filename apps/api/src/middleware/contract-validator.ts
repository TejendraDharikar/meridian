import { createRequire } from "node:module";
import type { RequestHandler } from "express";
import { middleware as openApiValidator } from "express-openapi-validator";

const require = createRequire(import.meta.url);

/** Absolute path of the OpenAPI contract shipped by @meridian/contract. */
export const CONTRACT_PATH = require.resolve("@meridian/contract/openapi.yaml");

export interface ContractValidatorOptions {
  /** Response checks catch contract drift in dev and test; they cost time, so production skips them. */
  validateResponses: boolean;
}

/**
 * Rejects any request that does not match the contract: unknown paths and methods, unknown query
 * parameters, and invalid bodies. Errors flow to the problem-details middleware.
 */
export function createContractValidator({
  validateResponses,
}: ContractValidatorOptions): RequestHandler[] {
  return openApiValidator({
    apiSpec: CONTRACT_PATH,
    validateApiSpec: true,
    // allErrors reports every invalid field at once so forms can show them together.
    // The JSON body limit in app.ts bounds the extra validation work.
    validateRequests: { allowUnknownQueryParameters: false, allErrors: true },
    validateResponses,
    // Auth cookies are checked by our own middleware from Phase 2, which needs the user row anyway.
    validateSecurity: false,
    ignoreUndocumented: false,
  });
}
