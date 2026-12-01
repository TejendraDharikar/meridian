/** Decimal places a currency uses (2 for NPR, 0 for JPY, 3 for KWD), from the runtime's ISO data. */
export function currencyDecimals(currency: string): number {
  return (
    new Intl.NumberFormat("en", { style: "currency", currency }).resolvedOptions()
      .maximumFractionDigits ?? 0
  );
}

/**
 * Minor units as a plain decimal string, e.g. 125050 NPR is "1250.50". Done with bigint, never
 * floats, so large amounts stay exact. No grouping or symbol, so spreadsheets read it as a number.
 */
export function formatMinorUnits(amountMinor: bigint, currency: string): string {
  const decimals = currencyDecimals(currency);
  const sign = amountMinor < 0n ? "-" : "";
  const digits = (amountMinor < 0n ? -amountMinor : amountMinor)
    .toString()
    .padStart(decimals + 1, "0");
  if (decimals === 0) return sign + digits;
  return `${sign}${digits.slice(0, -decimals)}.${digits.slice(-decimals)}`;
}
