import { z } from "zod";
import { minorUnitDigits, parseAmountToMinor } from "@/lib/money";

function amountHintFor(currency: string): string {
  const digits = minorUnitDigits(currency);
  return digits === 0
    ? "Enter a whole amount above 0"
    : `Enter an amount above 0 with up to ${String(digits)} decimals`;
}

/** An amount typed as text, turned into minor units, never through a float. */
export function amountField(currency: string) {
  return z.string().transform((text, context) => {
    const amountMinor = parseAmountToMinor(text.trim(), currency);
    if (amountMinor === null) {
      context.addIssue({ code: "custom", message: amountHintFor(currency) });
      return z.NEVER;
    }
    return amountMinor;
  });
}
