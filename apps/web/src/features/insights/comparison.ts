const PERCENT = 100;
const percentFormat = new Intl.NumberFormat("en-GB", {
  maximumFractionDigits: 0,
  signDisplay: "exceptZero",
});

/**
 * How a number moved, in words: "+20% vs the same days last week". Nothing is called better or
 * worse, because that depends on the number and the person. Null when there is nothing to compare.
 */
export function describeComparison(
  current: number | null,
  previous: number | null,
  comparedWith: string,
): string | null {
  if (current === null) return null;
  if (previous === null || previous === 0) {
    return current === 0 ? null : `Nothing logged for ${comparedWith}`;
  }
  const change = Math.round(((current - previous) / Math.abs(previous)) * PERCENT);
  if (change === 0) return `About the same as ${comparedWith}`;
  // A true minus sign, as elsewhere in the app.
  return `${percentFormat.format(change).replace("-", "−")}% vs ${comparedWith}`;
}
