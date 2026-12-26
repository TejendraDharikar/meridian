// Copied from apps/web/src/features/body/calculations.ts. Keep the two the same; share them on a third copy.

import type { ActivityLevel, Sex } from "./types";

/** The adult formulas below do not hold for children, who grow. */
export const ADULT_AGE = 18;

// World Health Organization classes for adults.
const HEALTHY_BMI_MIN = 18.5;
const OVERWEIGHT_BMI = 25;
const OBESITY_BMI = 30;
/** The top of the healthy range, just under where overweight starts. */
const HEALTHY_BMI_MAX = 24.9;

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  SEDENTARY: 1.2,
  LIGHT: 1.375,
  MODERATE: 1.55,
  ACTIVE: 1.725,
  VERY_ACTIVE: 1.9,
};
const CALORIE_ROUNDING = 10;

/** A gentle change: about 0.25 to 0.5 kg a week for most people. */
const LOSE_FACTOR = 0.85;
const GAIN_FACTOR = 1.1;
/** This close to the goal, the aim is to stay there. */
const AT_GOAL_KG = 1;

/** Grams of protein a day per kilogram, for someone who trains. */
const PROTEIN_PER_KG = { min: 1.2, max: 1.6 };

const WAIST_HEALTHY_MIN = 0.4;
const WAIST_INCREASED = 0.5;
const WAIST_HIGH = 0.6;

export interface Range {
  min: number;
  max: number;
}

export function bodyMassIndex(weightKg: number, heightCm: number): number {
  return weightKg / (heightCm / 100) ** 2;
}

export type BmiClass = "UNDER" | "HEALTHY" | "OVER" | "OBESE";

export function classifyBmi(bmi: number): BmiClass {
  if (bmi < HEALTHY_BMI_MIN) return "UNDER";
  if (bmi < OVERWEIGHT_BMI) return "HEALTHY";
  return bmi < OBESITY_BMI ? "OVER" : "OBESE";
}

/** The weights with a healthy BMI at this height, in kilograms. */
export function healthyWeightRange(heightCm: number): Range {
  const perBmi = (heightCm / 100) ** 2;
  return { min: HEALTHY_BMI_MIN * perBmi, max: HEALTHY_BMI_MAX * perBmi };
}

function roundCalories(calories: number): number {
  return Math.round(calories / CALORIE_ROUNDING) * CALORIE_ROUNDING;
}

interface RestingInput {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex;
}

/** What the body burns at rest in a day, by the Mifflin-St Jeor equation. */
export function restingCalories({ weightKg, heightCm, age, sex }: RestingInput): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return roundCalories(base + (sex === "MALE" ? 5 : -161));
}

/** What a normal day burns, activity included. */
export function dailyCalories(resting: number, level: ActivityLevel): number {
  return roundCalories(resting * ACTIVITY_FACTORS[level]);
}

export type Aim = "LOSE" | "KEEP" | "GAIN";

export function aimFor(weightKg: number, goalKg: number | null): Aim {
  if (goalKg === null || Math.abs(goalKg - weightKg) < AT_GOAL_KG) return "KEEP";
  return goalKg < weightKg ? "LOSE" : "GAIN";
}

/**
 * What to eat a day for the aim. The cut is a share rather than a fixed amount, so it never falls
 * below what the body burns at rest, whoever it is for.
 */
export function suggestedCalories(daily: number, aim: Aim): number {
  const factor = { LOSE: LOSE_FACTOR, KEEP: 1, GAIN: GAIN_FACTOR }[aim];
  return roundCalories(daily * factor);
}

/** Losing towards a goal under the healthy range is never something to suggest calories for. */
export function isGoalTooLow(goalKg: number, heightCm: number): boolean {
  return goalKg < healthyWeightRange(heightCm).min;
}

/**
 * Grams of protein a day. Counted on at most the heaviest healthy weight, because body fat does not
 * need protein and the sum would run away for heavier people.
 */
export function suggestedProtein(weightKg: number, heightCm: number): Range {
  const countedKg = Math.min(weightKg, healthyWeightRange(heightCm).max);
  return {
    min: Math.round(countedKg * PROTEIN_PER_KG.min),
    max: Math.round(countedKg * PROTEIN_PER_KG.max),
  };
}

export type WaistClass = "LOW" | "HEALTHY" | "INCREASED" | "HIGH";

/** Waist divided by height, rounded the way it is shown so the words always match the number. */
export function waistToHeight(waistCm: number, heightCm: number): number {
  return Math.round((waistCm / heightCm) * 100) / 100;
}

export function classifyWaist(ratio: number): WaistClass {
  if (ratio < WAIST_HEALTHY_MIN) return "LOW";
  if (ratio < WAIST_INCREASED) return "HEALTHY";
  return ratio < WAIST_HIGH ? "INCREASED" : "HIGH";
}
