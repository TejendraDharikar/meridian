import { formatMonth } from "@/lib/calendar-date";
import { formatMoney } from "@/lib/money";
import { bestMonth, savingsRatePercent } from "../trend-summary";
import type { MoneyTrend } from "../types";

const NOT_AVAILABLE = "—";

function StatTile({ label, value, detail }: { label: string; value: string; detail: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5 rounded-2xl bg-background p-4">
      <dt className="text-sm text-ink/75">{label}</dt>
      <dd className="font-display text-lg leading-tight font-bold sm:text-xl">{value}</dd>
      <dd className="text-xs text-ink/75">{detail}</dd>
    </div>
  );
}

/** Average income and spending, how much of the income was kept, and the best month. */
export function TrendStats({ trend }: Readonly<{ trend: MoneyTrend }>) {
  const format = (amount: number) => formatMoney(amount, trend.currency);
  const rate = savingsRatePercent(trend.totals);
  const best = bestMonth(trend.months);
  return (
    // Two columns at most: amounts such as "NPR 16,666.67" need the width to stay on one line.
    <dl className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
      <StatTile
        label="Average income"
        value={format(trend.averageIncomeMinor)}
        detail="per month"
      />
      <StatTile
        label="Average spent"
        value={format(trend.averageExpenseMinor)}
        detail="per month"
      />
      <StatTile
        label="Savings rate"
        value={rate === null ? NOT_AVAILABLE : `${String(rate)}%`}
        detail={
          rate === null ? "No income in this period" : `${format(trend.totals.netMinor)} kept`
        }
      />
      <StatTile
        label="Best month"
        value={best ? formatMonth(best.month) : NOT_AVAILABLE}
        detail={best ? `${format(best.netMinor)} net` : "No transactions yet"}
      />
    </dl>
  );
}
