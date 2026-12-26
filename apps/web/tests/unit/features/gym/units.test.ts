import { describe, expect, it } from "vitest";
import {
  formatClock,
  formatPlan,
  formatSeconds,
  formatSet,
  formatVolume,
  formatWeight,
  parseClock,
  parseSetFields,
  toSetFields,
} from "@/features/gym/units";
import { cardioSet, strengthSet } from "@tests/support/gym-fixtures";

describe("formatting", () => {
  it("shows grams as kilograms and seconds as minutes", () => {
    expect(formatWeight(72_500)).toBe("72.5 kg");
    expect(formatVolume(12_345_600)).toBe("12,346 kg");
    expect(formatSeconds(3900)).toBe("1h 5m");
    expect(formatSeconds(450)).toBe("7.5m");
  });

  it("shows a set the way its kind is counted", () => {
    expect(formatSet(strengthSet(8, 60_000), "STRENGTH")).toBe("8 × 60 kg");
    expect(formatSet({ ...strengthSet(12, 0), weightGrams: null }, "BODYWEIGHT")).toBe("12 reps");
    expect(formatSet(strengthSet(12, 5000), "BODYWEIGHT")).toBe("12 × +5 kg");
    expect(formatSet(cardioSet(1200, 4000), "CARDIO")).toBe("20m · 4 km");
    expect(formatSet(cardioSet(1200), "CARDIO")).toBe("20m");
  });
});

describe("set times and plans", () => {
  it.each([
    ["45", 45],
    ["1:30", 90],
    [" 12:05 ", 725],
    ["", null],
    ["0", null],
    ["1:75", null],
    ["soon", null],
    ["86401", null],
  ])("reads %j as %s seconds", (text, seconds) => {
    expect(parseClock(text)).toBe(seconds);
  });

  it("shows the time after a set of reps", () => {
    const set = { ...strengthSet(8, 60_000), durationSeconds: 75 };
    expect(formatClock(5)).toBe("0:05");
    expect(formatSet(set, "STRENGTH")).toBe("8 × 60 kg · 1:15");
  });

  it("refuses a wrong time instead of dropping it", () => {
    const fields = { amount: "8", load: "60" };
    expect(parseSetFields({ ...fields, time: "1:15" }, "STRENGTH")).toMatchObject({
      durationSeconds: 75,
    });
    expect(parseSetFields({ ...fields, time: "x" }, "STRENGTH")).toBeNull();
  });

  it("shows a plan as sets, reps and time, as far as they are planned", () => {
    expect(formatPlan({ setCount: 3, targetReps: 10, targetSeconds: 45 }, "STRENGTH")).toBe(
      "3 × 10 · 0:45",
    );
    expect(formatPlan({ setCount: 1, targetSeconds: 1200 }, "CARDIO")).toBe("1 × 20m");
    expect(formatPlan({ setCount: 3 }, "STRENGTH")).toBe("3 sets");
  });
});

describe("parseSetFields", () => {
  it("reads reps and kilograms, also with a comma", () => {
    expect(parseSetFields({ amount: "8", load: "22,5" }, "STRENGTH")).toEqual(
      strengthSet(8, 22_500),
    );
  });

  it("needs a weight for weights, but not for bodyweight or a distance for cardio", () => {
    expect(parseSetFields({ amount: "8", load: "" }, "STRENGTH")).toBeNull();
    expect(parseSetFields({ amount: "8", load: "" }, "BODYWEIGHT")).toMatchObject({ reps: 8 });
    expect(parseSetFields({ amount: "7.5", load: "" }, "CARDIO")).toEqual(cardioSet(450));
  });

  it.each([
    { amount: "0", load: "20" },
    { amount: "8.5", load: "20" },
    { amount: "8", load: "-1" },
    { amount: "8", load: "heavy" },
    { amount: "1001", load: "20" },
  ])("rejects $amount reps with $load kg", (fields) => {
    expect(parseSetFields(fields, "STRENGTH")).toBeNull();
  });

  it("rejects a wrong optional field instead of dropping it", () => {
    expect(parseSetFields({ amount: "8", load: "x" }, "BODYWEIGHT")).toBeNull();
  });

  it("reads back what a saved set was typed as", () => {
    const set = strengthSet(8, 22_500);
    expect(parseSetFields(toSetFields(set, "STRENGTH"), "STRENGTH")).toEqual(set);
    const run = cardioSet(1230, 4200);
    expect(parseSetFields(toSetFields(run, "CARDIO"), "CARDIO")).toEqual(run);
  });
});
