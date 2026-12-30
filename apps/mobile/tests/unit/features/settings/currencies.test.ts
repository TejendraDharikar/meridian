import { findCurrencies } from "@/features/settings/currencies";
import { CURRENCY_NAMES } from "@/features/settings/currency-names";

const codesFor = (search: string) => findCurrencies(search).map(({ value }) => value);

describe("findCurrencies", () => {
  it("offers a few common currencies before anything is typed", () => {
    expect(codesFor("  ")).toEqual(["NPR", "INR", "USD", "EUR", "GBP", "AUD", "AED", "QAR"]);
  });

  it("finds by code or by name, in any case", () => {
    expect(findCurrencies("npr")).toEqual([{ value: "NPR", label: "NPR · Nepalese Rupee" }]);
    expect(codesFor("rupee")).toEqual(expect.arrayContaining(["INR", "LKR", "NPR", "PKR"]));
  });

  it("puts the common currencies first, so a broad search does not cut them off", () => {
    expect(codesFor("dollar").slice(0, 3)).toEqual(["AUD", "USD", "BBD"]);
  });

  it("finds nothing for a currency that does not exist", () => {
    expect(codesFor("galleon")).toEqual([]);
  });

  it("keeps a broad search short", () => {
    expect(codesFor("a")).toHaveLength(12);
  });

  it("lists only currencies the API accepts", () => {
    // The API checks against the same list (apps/api/src/lib/locale-validation.ts).
    const accepted = new Set(Intl.supportedValuesOf("currency"));
    expect(Object.keys(CURRENCY_NAMES).filter((code) => !accepted.has(code))).toEqual([]);
  });
});
