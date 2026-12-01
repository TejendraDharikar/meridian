import { type FieldError, ValidationError } from "../errors/app-errors.js";
import { isValidCurrency, isValidTimeZone } from "../lib/locale-validation.js";

interface LocaleSettings {
  timeZone?: string | undefined;
  currency?: string | undefined;
}

/**
 * The contract checks the shape of these fields; this checks they name a real time zone and currency.
 * Throws ValidationError listing every invalid field.
 */
export function assertValidLocaleSettings({ timeZone, currency }: LocaleSettings): void {
  const fieldErrors: FieldError[] = [];
  if (timeZone !== undefined && !isValidTimeZone(timeZone)) {
    fieldErrors.push({ path: "/body/timeZone", message: "must be an IANA time zone" });
  }
  if (currency !== undefined && !isValidCurrency(currency)) {
    fieldErrors.push({ path: "/body/currency", message: "must be an ISO 4217 currency code" });
  }
  if (fieldErrors.length > 0) {
    throw new ValidationError("Invalid profile settings", fieldErrors);
  }
}
