import { describe, expect, it } from "vitest";
import { currencyDecimals, formatMinorUnits } from "../../../src/lib/minor-units.js";

describe("formatMinorUnits", () => {
  it("uses each currency's decimal places", () => {
    expect(formatMinorUnits(125_050n, "NPR")).toBe("1250.50");
    expect(formatMinorUnits(1_250n, "JPY")).toBe("1250");
    expect(formatMinorUnits(1_250n, "KWD")).toBe("1.250");
    expect(currencyDecimals("USD")).toBe(2);
  });

  it("pads small amounts and keeps huge ones exact", () => {
    expect(formatMinorUnits(5n, "NPR")).toBe("0.05");
    expect(formatMinorUnits(0n, "NPR")).toBe("0.00");
    expect(formatMinorUnits(18_446_744_073_709_551_615n, "USD")).toBe("184467440737095516.15");
  });

  it("signs negative amounts", () => {
    expect(formatMinorUnits(-150n, "NPR")).toBe("-1.50");
  });
});
