// Copied from apps/web/tests/unit/lib/money.test.ts, with the module it tests.
import {
  formatCompactAmount,
  formatMoney,
  minorToDecimalString,
  minorUnitDigits,
  parseAmountToMinor,
} from "@/lib/money";

describe("minorUnitDigits", () => {
  it("knows each currency's decimal places", () => {
    expect(minorUnitDigits("NPR")).toBe(2);
    expect(minorUnitDigits("JPY")).toBe(0);
    expect(minorUnitDigits("KWD")).toBe(3);
  });
});

describe("parseAmountToMinor", () => {
  it.each([
    ["1250.50", "NPR", 125_050],
    ["1,250.5", "NPR", 125_050],
    ["0.01", "NPR", 1],
    ["1250", "NPR", 125_000],
    ["1250.", "NPR", 125_000],
    ["980", "JPY", 980],
    ["1.005", "KWD", 1_005],
    // 0.1 + 0.2 style values stay exact because nothing is a float.
    ["0.30", "USD", 30],
  ])("parses %s %s as %i", (input, currency, expected) => {
    expect(parseAmountToMinor(input, currency)).toBe(expected);
  });

  it.each([
    ["", "NPR"],
    ["0", "NPR"],
    ["0.00", "NPR"],
    ["-5", "NPR"],
    ["1.234", "NPR"],
    ["1.5", "JPY"],
    ["abc", "NPR"],
    ["1e5", "NPR"],
    ["99999999999999999", "NPR"],
  ])("rejects %s %s", (input, currency) => {
    expect(parseAmountToMinor(input, currency)).toBeNull();
  });
});

describe("minorToDecimalString", () => {
  it("places the decimal point from the currency", () => {
    expect(minorToDecimalString(125_050, "NPR")).toBe("1250.50");
    expect(minorToDecimalString(5, "NPR")).toBe("0.05");
    expect(minorToDecimalString(-5, "NPR")).toBe("-0.05");
    expect(minorToDecimalString(980, "JPY")).toBe("980");
  });
});

describe("formatMoney", () => {
  // Intl puts a no-break space between the currency code and the number.
  it("formats with the currency and grouping", () => {
    expect(formatMoney(125_050, "NPR")).toBe("NPR\u00a01,250.50");
    expect(formatMoney(-2_000, "USD")).toBe("-$20.00");
    expect(formatMoney(Number.MAX_SAFE_INTEGER, "NPR")).toBe("NPR\u00a090,071,992,547,409.91");
  });
});

describe("formatCompactAmount", () => {
  it("shortens thousands and millions of the currency's main unit", () => {
    expect(formatCompactAmount(0, "NPR")).toBe("0");
    expect(formatCompactAmount(50_000, "NPR")).toBe("500");
    expect(formatCompactAmount(150_000, "NPR")).toBe("1.5K");
    expect(formatCompactAmount(200_000_000, "NPR")).toBe("2M");
    expect(formatCompactAmount(5000, "JPY")).toBe("5K");
    expect(formatCompactAmount(5_432_155, "NPR")).toBe("54.3K");
  });
});
