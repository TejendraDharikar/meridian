/** True for IANA time zone names the runtime understands, such as `Asia/Kathmandu` or `UTC`. */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const SUPPORTED_CURRENCIES = new Set(Intl.supportedValuesOf("currency"));

/** True for ISO 4217 codes the runtime knows, such as `NPR` or `USD`. */
export function isValidCurrency(code: string): boolean {
  return SUPPORTED_CURRENCIES.has(code);
}
