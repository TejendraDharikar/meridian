import { describe, expect, it } from "vitest";
import { toSafeAmount } from "../../../src/lib/money-amount.js";

describe("toSafeAmount", () => {
  it("converts amounts JSON can carry exactly", () => {
    expect(toSafeAmount(125_050n)).toBe(125_050);
    expect(toSafeAmount(-500n)).toBe(-500);
    expect(toSafeAmount(BigInt(Number.MAX_SAFE_INTEGER))).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("refuses amounts that would be rounded", () => {
    expect(() => toSafeAmount(BigInt(Number.MAX_SAFE_INTEGER) + 1n)).toThrow(RangeError);
  });
});
