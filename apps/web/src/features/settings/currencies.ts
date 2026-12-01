const DISPLAY_LOCALE = "en";

export interface CurrencyOption {
  code: string;
  label: string;
}

/** Every ISO 4217 currency the browser knows, labelled like "NPR · Nepalese Rupee", sorted by code. */
export function listCurrencyOptions(): CurrencyOption[] {
  const names = new Intl.DisplayNames([DISPLAY_LOCALE], { type: "currency" });
  return Intl.supportedValuesOf("currency").map((code) => ({
    code,
    label: `${code} · ${names.of(code) ?? code}`,
  }));
}
