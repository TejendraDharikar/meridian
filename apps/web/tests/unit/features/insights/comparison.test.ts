import { describe, expect, it } from "vitest";
import { describeComparison } from "@/features/insights/comparison";

const BEFORE = "the week before";

describe("describeComparison", () => {
  it("gives the change in whole percent with a sign", () => {
    expect(describeComparison(120, 100, BEFORE)).toBe("+20% vs the week before");
    expect(describeComparison(50, 100, BEFORE)).toBe("−50% vs the week before");
    expect(describeComparison(0, 100, BEFORE)).toBe("−100% vs the week before");
  });

  it("does not report a change too small to show", () => {
    expect(describeComparison(1001, 1000, BEFORE)).toBe("About the same as the week before");
  });

  it("never divides by nothing", () => {
    expect(describeComparison(5, 0, BEFORE)).toBe("Nothing logged for the week before");
    expect(describeComparison(5, null, BEFORE)).toBe("Nothing logged for the week before");
    expect(describeComparison(0, 0, BEFORE)).toBeNull();
    expect(describeComparison(null, 7, BEFORE)).toBeNull();
  });
});
