import type { Insights, InsightTotals } from "./types";

const hideMoney = (totals: InsightTotals): InsightTotals => ({
  ...totals,
  incomeMinor: 0,
  expenseMinor: 0,
});

/** The same period as if nothing was spent or earned, which leaves the money parts out. */
export function withoutMoney(insights: Insights): Insights {
  return {
    ...insights,
    totals: hideMoney(insights.totals),
    previousTotals: hideMoney(insights.previousTotals),
    buckets: insights.buckets.map((bucket) => ({ ...bucket, totals: hideMoney(bucket.totals) })),
  };
}
