import type { components } from "@meridian/contract";

// Copied from apps/web/src/lib/problem.ts. Move both to a shared package on a third copy.

export type Problem = components["schemas"]["Problem"];

const HTTP_TOO_MANY_REQUESTS = 429;
const BODY_PATH_PREFIX = "/body/";

/** Narrows an unknown thrown value to an RFC 7807 problem from the API. */
export function isProblem(value: unknown): value is Problem {
  return (
    typeof value === "object" &&
    value !== null &&
    "status" in value &&
    typeof value.status === "number" &&
    "title" in value &&
    typeof value.title === "string"
  );
}

/** The API's rate limit answer, which says how long to wait. */
export function isTooManyRequests(error: unknown): boolean {
  return isProblem(error) && error.status === HTTP_TOO_MANY_REQUESTS;
}

/** A message for the user: the API's detail when there is one, otherwise the fallback. */
export function getProblemMessage(error: unknown, fallback: string): string {
  return isProblem(error) && error.detail ? error.detail : fallback;
}

/** Field errors keyed by body field name, e.g. `/body/email` becomes `email`. */
export function getBodyFieldErrors(error: unknown): Map<string, string> {
  const fieldErrors = new Map<string, string>();
  if (!isProblem(error)) return fieldErrors;
  for (const { path, message } of error.errors ?? []) {
    if (path.startsWith(BODY_PATH_PREFIX)) {
      fieldErrors.set(path.slice(BODY_PATH_PREFIX.length), message);
    }
  }
  return fieldErrors;
}
