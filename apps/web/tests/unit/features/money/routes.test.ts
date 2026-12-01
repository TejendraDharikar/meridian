import { describe, expect, it } from "vitest";
import { moneyPath, parseMoneyView } from "@/features/money/routes";

describe("moneyPath", () => {
  it("keeps the everyday case plain and adds only what differs", () => {
    expect(moneyPath("2026-11", "2026-11")).toBe("/money");
    expect(moneyPath("2026-10", "2026-11")).toBe("/money?month=2026-10");
    expect(moneyPath("2026-11", "2026-11", "trends")).toBe("/money?view=trends");
    expect(moneyPath("2026-10", "2026-11", "trends")).toBe("/money?month=2026-10&view=trends");
  });
});

describe("parseMoneyView", () => {
  it("reads the trends view and treats anything else as the month view", () => {
    expect(parseMoneyView("trends")).toBe("trends");
    expect(parseMoneyView("month")).toBe("month");
    expect(parseMoneyView("charts")).toBe("month");
    expect(parseMoneyView(undefined)).toBe("month");
  });
});
