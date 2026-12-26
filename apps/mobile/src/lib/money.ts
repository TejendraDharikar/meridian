// Copied from apps/web/src/lib/money.ts (parsing and formatting only). Move both to a shared
// package on a third copy.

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

const COMPACT_STEPS = [
  { size: 1_000_000, suffix: "M" },
  { size: 1000, suffix: "K" },
] as const;
const DECIMAL_BASE = 10;

function toOneDecimal(value: number): number {
  return Math.round(value * DECIMAL_BASE) / DECIMAL_BASE;
}

/**
 * A short amount for a chart, without its currency: 5000000 NPR → "50K", 5432100 → "54.3K". Written by hand,
 * because Intl's compact notation needs a newer Android than the app supports.
 */
export function formatCompactAmount(amountMinor: number, currency: string): string {
  const amount = amountMinor / DECIMAL_BASE ** minorUnitDigits(currency);
  const step = COMPACT_STEPS.find(({ size }) => amount >= size);
  return step
    ? `${String(toOneDecimal(amount / step.size))}${step.suffix}`
    : String(toOneDecimal(amount));
}
