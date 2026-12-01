/**
 * Money is integer minor units (paisa for NPR) everywhere. Converting to and from what people type
 * and read is done on strings, so no amount ever passes through a float.
 */

const AMOUNT_INPUT_PATTERN = /^(\d+)(?:\.(\d*))?$/;
const GROUPING_CHARACTERS = /[,\s]/g;
const FORMAT_LOCALE = "en";
const DECIMAL_STRING_PATTERN = /^-?\d+(\.\d+)?$/;

/** Decimal places of a currency's minor unit: 2 for NPR and USD, 0 for JPY, 3 for KWD. */
export function minorUnitDigits(currency: string): number {
  return (
    new Intl.NumberFormat(FORMAT_LOCALE, { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 0
  );
}

/**
 * Parses what someone typed ("1,250.5") into minor units (125050). Returns null for anything that
 * is not a positive amount with at most the currency's decimal places.
 */
export function parseAmountToMinor(input: string, currency: string): number | null {
  const match = AMOUNT_INPUT_PATTERN.exec(input.replace(GROUPING_CHARACTERS, ""));
  if (!match) return null;
  const [, whole = "", fraction = ""] = match;
  const digits = minorUnitDigits(currency);
  if (fraction.length > digits) return null;
  const minor = Number(`${whole}${fraction.padEnd(digits, "0")}`);
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}

/** Minor units as a plain decimal string: 125050 → "1250.50", -5 → "-0.05". */
export function minorToDecimalString(amountMinor: number, currency: string): string {
  const digits = minorUnitDigits(currency);
  const sign = amountMinor < 0 ? "-" : "";
  const absolute = String(Math.abs(amountMinor)).padStart(digits + 1, "0");
  if (digits === 0) return `${sign}${absolute}`;
  return `${sign}${absolute.slice(0, -digits)}.${absolute.slice(-digits)}`;
}

function isDecimalString(value: string): value is Intl.StringNumericLiteral {
  return DECIMAL_STRING_PATTERN.test(value);
}

/** Minor units for display, e.g. 125050 NPR → "NPR 1,250.50". */
export function formatMoney(amountMinor: number, currency: string): string {
  const decimal = minorToDecimalString(amountMinor, currency);
  if (!isDecimalString(decimal)) throw new RangeError(`Not an amount: ${decimal}`);
  // A numeric string keeps full precision; Intl formats it without converting to a float.
  return new Intl.NumberFormat(FORMAT_LOCALE, { style: "currency", currency }).format(decimal);
}

/** Short amounts for chart axes, e.g. 5000000 NPR → "NPR 50K". */
export function formatCompactMoney(amountMinor: number, currency: string): string {
  const decimal = minorToDecimalString(amountMinor, currency);
  if (!isDecimalString(decimal)) throw new RangeError(`Not an amount: ${decimal}`);
  return new Intl.NumberFormat(FORMAT_LOCALE, {
    style: "currency",
    currency,
    notation: "compact",
  }).format(decimal);
}
