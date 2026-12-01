import { describe, expect, it } from "vitest";
import { isValidCurrency, isValidTimeZone } from "../../../src/lib/locale-validation.js";

describe("isValidTimeZone", () => {
  it.each(["Asia/Kathmandu", "UTC", "Europe/London"])("accepts %s", (timeZone) => {
    expect(isValidTimeZone(timeZone)).toBe(true);
  });

  it.each(["Mars/Olympus", "Nepal", ""])("rejects %j", (timeZone) => {
    expect(isValidTimeZone(timeZone)).toBe(false);
  });
});

describe("isValidCurrency", () => {
  it.each(["NPR", "USD", "INR"])("accepts %s", (code) => {
    expect(isValidCurrency(code)).toBe(true);
  });

  it.each(["XYZ", "npr", "RUPEE"])("rejects %s", (code) => {
    expect(isValidCurrency(code)).toBe(false);
  });
});
