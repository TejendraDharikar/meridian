import { ValidationError } from "../errors/app-errors.js";

/**
 * Trims a required text field. The contract's minLength accepts "   ", so a blank value is caught
 * here and reported against the field it came from.
 */
export function requireNonBlank(value: string, path: string, label: string): string {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    throw new ValidationError(`${label} cannot be blank`, [
      { path, message: `Enter a ${label.toLowerCase()}` },
    ]);
  }
  return trimmed;
}
