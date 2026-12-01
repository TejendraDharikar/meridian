"use client";

import { formatMoney } from "@/lib/money";
import { useCountUp } from "@/lib/use-count-up";

interface MoneyAmountProps {
  amountMinor: number;
  currency: string;
  className?: string;
}

/** An amount that counts up when it appears. While it counts, screen readers get only the final value. */
export function CountingMoneyAmount({ amountMinor, currency, className = "" }: MoneyAmountProps) {
  const shown = useCountUp(amountMinor);
  if (shown === amountMinor) {
    return <span className={className}>{formatMoney(amountMinor, currency)}</span>;
  }
  return (
    <span className={className}>
      <span aria-hidden="true">{formatMoney(shown, currency)}</span>
      <span className="sr-only">{formatMoney(amountMinor, currency)}</span>
    </span>
  );
}
