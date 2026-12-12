import { getProblemMessage, isProblem, isTooManyRequests } from "@/lib/problem";
import { MissingSessionError } from "./use-auth";

const TOO_MANY_ATTEMPTS = "Too many attempts. Please wait a few minutes and try again.";
const UNREACHABLE = "Could not reach Meridian. Check your connection and try again.";

const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;

/** The message for a failed sign-in step; `fallback` covers answers without a reason. */
export function authErrorMessage(error: unknown, fallback: string): string {
  if (isTooManyRequests(error)) return getProblemMessage(error, TOO_MANY_ATTEMPTS);
  // fetch rejects with a TypeError when the server cannot be reached, and so does a timeout.
  if (error instanceof TypeError) return UNREACHABLE;
  if (error instanceof MissingSessionError) return fallback;
  return getProblemMessage(error, fallback);
}

function hasStatus(error: unknown, status: number): boolean {
  return isProblem(error) && error.status === status;
}

/** Sign-up step 1: the email already belongs to a finished account. */
export const isEmailTaken = (error: unknown) => hasStatus(error, HTTP_CONFLICT);

/** Reset step 1: no account uses the email. */
export const isUnknownEmail = (error: unknown) => hasStatus(error, HTTP_NOT_FOUND);

/** Step 3: the ticket from the code step has expired or was used. */
export const isTicketExpired = (error: unknown) => hasStatus(error, HTTP_UNAUTHORIZED);
