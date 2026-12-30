import type { Choice } from "@/components/choice-group";
import { CURRENCY_NAMES, type CurrencyCode } from "./currency-names";

/** More than fit on a phone's screen at once are no help; typing more letters narrows them. */
const MAX_FOUND = 12;

/** Offered before anything is typed: Nepal's, its neighbour's, and where Nepalis work abroad. */
const COMMON: readonly CurrencyCode[] = ["NPR", "INR", "USD", "EUR", "GBP", "AUD", "AED", "QAR"];

/** "NPR · Nepalese Rupee", as on the website. */
function toChoice(code: string, name: string): Choice<string> {
  return { value: code, label: `${code} · ${name}` };
}

const isCommon = ({ value }: Choice<string>) => COMMON.some((code) => code === value);

/**
 * Currencies whose code or name holds what was typed, or the common ones for an empty search. The
 * common ones come first, or "dollar" would run out of room before the US one.
 */
export function findCurrencies(search: string): Choice<string>[] {
  const wanted = search.trim().toLowerCase();
  if (wanted === "") return COMMON.map((code) => toChoice(code, CURRENCY_NAMES[code]));
  return Object.entries(CURRENCY_NAMES)
    .map(([code, name]) => toChoice(code, name))
    .filter(({ label }) => label.toLowerCase().includes(wanted))
    .sort((a, b) => Number(isCommon(b)) - Number(isCommon(a)))
    .slice(0, MAX_FOUND);
}
