import { describe, expect, it } from "vitest";
import {
  aimFor,
  bodyMassIndex,
  classifyBmi,
  classifyWaist,
  dailyCalories,
  healthyWeightRange,
  restingCalories,
  suggestedCalories,
  suggestedProtein,
  waistToHeight,
} from "@/features/body/calculations";
import { centimetersPer, kilogramsPer } from "@/features/body/units";

describe("body mass index", () => {
  it("divides weight by height squared", () => {
    expect(bodyMassIndex(70, 175)).toBeCloseTo(22.86, 2);
  });

  it.each([
    [18.4, "UNDER"],
    [18.5, "HEALTHY"],
    [24.99, "HEALTHY"],
    [25, "OVER"],
    [30, "OBESE"],
  ])("puts %s in class %s", (bmi, expected) => {
    expect(classifyBmi(bmi)).toBe(expected);
  });

  it("gives the healthy weights for a height", () => {
    const { min, max } = healthyWeightRange(170);
    expect(min).toBeCloseTo(53.5, 1);
    expect(max).toBeCloseTo(72, 1);
  });
});

describe("calories", () => {
  // 10 × 70 + 6.25 × 175 − 5 × 30 = 1643.75, then +5 or −161 (Mifflin-St Jeor).
  const person = { weightKg: 70, heightCm: 175, age: 30 };

  it("follows the Mifflin-St Jeor equation, rounded to tens", () => {
    expect(restingCalories({ ...person, sex: "MALE" })).toBe(1650);
    expect(restingCalories({ ...person, sex: "FEMALE" })).toBe(1480);
    expect(dailyCalories(1650, "MODERATE")).toBe(2560);
  });

  it("never suggests less than the body burns at rest", () => {
    for (const resting of [900, 1480, 2400]) {
      const suggested = suggestedCalories(dailyCalories(resting, "SEDENTARY"), "LOSE");
      expect(suggested).toBeGreaterThanOrEqual(resting);
    }
  });

  it("aims at the goal, and keeps the weight within a kilogram of it or without one", () => {
    expect(aimFor(80, 70)).toBe("LOSE");
    expect(aimFor(60, 70)).toBe("GAIN");
    expect(aimFor(70.5, 70)).toBe("KEEP");
    expect(aimFor(70, null)).toBe("KEEP");
    expect(suggestedCalories(2500, "KEEP")).toBe(2500);
    expect(suggestedCalories(2500, "GAIN")).toBe(2750);
  });
});

it("counts protein on at most the heaviest healthy weight", () => {
  expect(suggestedProtein(60, 170)).toEqual({ min: 72, max: 96 });
  expect(suggestedProtein(120, 170)).toEqual(suggestedProtein(90, 170));
});

it("classes a waist by the ratio that is shown", () => {
  expect(classifyWaist(waistToHeight(60, 170))).toBe("LOW");
  expect(classifyWaist(waistToHeight(80, 170))).toBe("HEALTHY");
  // 84.8 / 170 shows as 0.50, so it must not read as under half.
  expect(waistToHeight(84.8, 170)).toBe(0.5);
  expect(classifyWaist(0.5)).toBe("INCREASED");
  expect(classifyWaist(0.6)).toBe("HIGH");
});

it("knows kilograms, pounds, centimetres and inches, and nothing else", () => {
  expect(kilogramsPer(" KG ")).toBe(1);
  expect(kilogramsPer("lbs")).toBeCloseTo(0.4536, 4);
  expect(kilogramsPer("stone")).toBeNull();
  expect(kilogramsPer(null)).toBeNull();
  expect(centimetersPer("in")).toBe(2.54);
  expect(centimetersPer("kg")).toBeNull();
});
