import { describe, expect, it } from "vitest";
import { readQuickAdd } from "@/features/money/quick-add";

// A Saturday.
const TODAY = "2026-12-26";

function read(line: string, currency = "NPR") {
  return readQuickAdd(line, currency, TODAY);
}

describe("readQuickAdd", () => {
  it.each([
    ["450 momo", null, "450", null, "momo"],
    ["momo 450", null, "450", null, "momo"],
    ["spent 1,200 on taxi yesterday", "EXPENSE", "1200", "2026-12-25", "taxi"],
    ["Spent 450 on momo at lunch", "EXPENSE", "450", null, "momo at lunch"],
    ["i paid Ram 500 for lunch", "EXPENSE", "500", null, "Ram for lunch"],
    ["got 50000 salary", "INCOME", "50000", null, "salary"],
    ["got paid 1,20,000", "INCOME", "120000", null, ""],
    ["received Rs. 500 from Sita", "INCOME", "500", null, "from Sita"],
    ["earned 3000 tutoring", "INCOME", "3000", null, "tutoring"],
    // "got" something is buying it.
    ["got momo 450", null, "450", null, "momo"],
    ["bus for 25.50", null, "25.50", null, "bus"],
  ])("reads %j", (line, type, amount, date, note) => {
    expect(read(line)).toEqual({ type, amount, date, note, unclear: [] });
  });

  it.each([
    ["450 momo today", "2026-12-26"],
    ["450 momo day before yesterday", "2026-12-24"],
    ["450 momo 3 days ago", "2026-12-23"],
    ["450 momo on friday", "2026-12-25"],
    ["450 momo saturday", "2026-12-26"],
    ["450 momo last saturday", "2026-12-19"],
    ["450 momo on 20 Dec", "2026-12-20"],
    ["450 momo december 1st", "2026-12-01"],
    // Not yet this year, so it was last year.
    ["450 momo 30 dec", "2025-12-30"],
    ["450 momo 2026-11-05", "2026-11-05"],
  ])("finds the day in %j", (line, date) => {
    expect(read(line)).toEqual({ type: null, amount: "450", date, note: "momo", unclear: [] });
  });

  it.each([
    ["2 coffees rs 450", "450", "2 coffees"],
    ["2 coffees 450 rupees", "450", "2 coffees"],
    ["2 coffees NPR450", "450", "2 coffees"],
    ["7up 60", "60", "7up"],
    ["2kg rice 300", "300", "2kg rice"],
    ["20% off shoes 1500", "1500", "20% off shoes"],
    ["450 sun cream", "450", "sun cream"],
  ])("picks the amount in %j", (line, amount, note) => {
    expect(read(line)).toMatchObject({ amount, note, unclear: [] });
  });

  it.each([
    "2 coffees 450",
    "momo",
    "",
    "$5 coffee",
    "4,50 tea",
    "12.345 tea",
    "0 tea",
    "-450 momo",
  ])("leaves the amount open in %j", (line) => {
    expect(read(line)).toMatchObject({ amount: null, unclear: ["amount"] });
  });

  it("leaves the day open when two are named, and ignores one that does not exist", () => {
    expect(read("450 momo yesterday or friday")).toMatchObject({ date: null, unclear: ["date"] });
    expect(read("rs 450 momo 31 feb")).toMatchObject({ date: null, note: "momo 31 feb" });
  });

  it("follows the user's currency", () => {
    expect(read("$5.50 coffee", "USD")).toMatchObject({ amount: "5.50", note: "coffee" });
    expect(read("rs 5 coffee", "USD")).toMatchObject({ amount: "5", note: "rs coffee" });
    expect(read("1.5 tea", "JPY")).toMatchObject({ amount: null });
  });
});
