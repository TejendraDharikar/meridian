/**
 * Amounts are integer minor units (paisa for NPR). The database returns them as bigint; JSON carries them as
 * numbers, which are exact only up to Number.MAX_SAFE_INTEGER. Converting here fails loudly instead
 * of silently rounding money.
 */
export function toSafeAmount(value: bigint): number {
  const amount = Number(value);
  if (!Number.isSafeInteger(amount)) {
    throw new RangeError(`Amount ${value.toString()} is too large to send exactly`);
  }
  return amount;
}
