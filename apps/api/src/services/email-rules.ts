import { UnauthorizedError, ValidationError } from "../errors/app-errors.js";

/** Emails are compared case-insensitively; storing them lowercase keeps that true everywhere. */
export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** One message for every bad code, so an attacker learns nothing about why it failed. */
export function invalidCodeError(): ValidationError {
  return new ValidationError("The code is incorrect or has expired. Ask for a new code.", [
    { path: "/body/code", message: "is incorrect or has expired" },
  ]);
}

/** The ticket from the code step is missing, expired, spent or for another flow. */
export function invalidTicketError(): UnauthorizedError {
  return new UnauthorizedError("This step has expired. Please start again and enter a new code.");
}
