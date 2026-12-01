export const BUDGET_STATUSES = ["ON_TRACK", "NEAR", "OVER"] as const;
export type BudgetStatus = (typeof BUDGET_STATUSES)[number];

/** Spending at or above this share of the limit counts as near it. */
export const NEAR_LIMIT_PERCENT = 80n;
const WHOLE_PERCENT = 100n;

/**
 * How spending compares with a limit. Reaching the limit exactly is still NEAR; only spending
 * past it is OVER. Compared as bigint percentages, so no division or rounding is involved.
 */
export function deriveBudgetStatus(spentMinor: bigint, limitMinor: bigint): BudgetStatus {
  if (spentMinor > limitMinor) return "OVER";
  if (spentMinor * WHOLE_PERCENT >= limitMinor * NEAR_LIMIT_PERCENT) return "NEAR";
  return "ON_TRACK";
}
