import { describe, expect, it } from "vitest";
import { deriveBudgetStatus } from "../../../src/services/budget-status.js";

const LIMIT = 10_000n;

describe("deriveBudgetStatus", () => {
  it.each([
    ["nothing spent", 0n, "ON_TRACK"],
    ["just under 80%", 7_999n, "ON_TRACK"],
    ["exactly 80%", 8_000n, "NEAR"],
    ["exactly the limit", LIMIT, "NEAR"],
    ["one paisa over", 10_001n, "OVER"],
    ["far over", 50_000n, "OVER"],
  ])("%s is %s", (_case, spent, expected) => {
    expect(deriveBudgetStatus(spent, LIMIT)).toBe(expected);
  });

  it("stays exact for limits beyond the float range", () => {
    const huge = BigInt(Number.MAX_SAFE_INTEGER);
    expect(deriveBudgetStatus(huge, huge)).toBe("NEAR");
    expect(deriveBudgetStatus(huge + 1n, huge)).toBe("OVER");
  });
});
