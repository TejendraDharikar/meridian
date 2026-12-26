// Copied from apps/web/src/features/body/body-numbers.ts. Keep the two the same; share them on a third copy.

import type { CalendarDate } from "@/lib/dates";
import {
  ADULT_AGE,
  type Aim,
  aimFor,
  type BmiClass,
  bodyMassIndex,
  classifyBmi,
  classifyWaist,
  dailyCalories,
  healthyWeightRange,
  isGoalTooLow,
  type Range,
  restingCalories,
  suggestedCalories,
  suggestedProtein,
  type WaistClass,
  waistToHeight,
} from "./calculations";
import type { BodyProfile } from "./types";

const MILLIMETERS_PER_CENTIMETER = 10;
const GRAMS_PER_KILOGRAM = 1000;

export interface BodyFacts {
  profile: BodyProfile;
  weightKg: number | undefined;
  waistCm: number | undefined;
  today: CalendarDate;
}

export interface BodyNumbers {
  /** What still has to be filled in, in words, before every number can be worked out. */
  missing: string[];
  isChild: boolean;
  bmi: { value: number; class: BmiClass } | null;
  healthyWeightKg: Range | null;
  calories: { resting: number; daily: number; suggested: number; aim: Aim } | null;
  proteinGrams: Range | null;
  isGoalTooLow: boolean;
  waist: { ratio: number; class: WaistClass } | null;
}

/** Whole years lived on a day. Someone born on 29 February has their birthday on 1 March. */
export function ageOn(birthDate: CalendarDate, today: CalendarDate): number {
  const years = Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4));
  return today.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

function missingDetails({ profile, weightKg }: BodyFacts): string[] {
  const details: [unknown, string][] = [
    [weightKg ?? null, "weight"],
    [profile.heightMillimeters, "height"],
    [profile.birthDate, "birth date"],
    [profile.sex, "sex"],
    [profile.activityLevel, "activity level"],
  ];
  return details.flatMap(([value, name]) => (value === null ? [name] : []));
}

function caloriesFor(profile: BodyProfile, weightKg: number, heightCm: number, age: number) {
  if (profile.sex === null || profile.activityLevel === null) return null;
  const resting = restingCalories({ weightKg, heightCm, age, sex: profile.sex });
  const daily = dailyCalories(resting, profile.activityLevel);
  const goalKg = goalKilograms(profile);
  const aim = goalKg !== null && isGoalTooLow(goalKg, heightCm) ? "KEEP" : aimFor(weightKg, goalKg);
  return { resting, daily, suggested: suggestedCalories(daily, aim), aim };
}

export function goalKilograms({ goalWeightGrams }: BodyProfile): number | null {
  return goalWeightGrams === null ? null : goalWeightGrams / GRAMS_PER_KILOGRAM;
}

/**
 * Every number the details allow. A number whose inputs are missing is null and never guessed, and
 * the ones that only hold for adults stay null until the birth date says so.
 */
export function buildBodyNumbers(facts: BodyFacts): BodyNumbers {
  const { profile, weightKg, waistCm, today } = facts;
  const heightCm =
    profile.heightMillimeters === null
      ? null
      : profile.heightMillimeters / MILLIMETERS_PER_CENTIMETER;
  const age = profile.birthDate === null ? null : ageOn(profile.birthDate, today);
  const goalKg = goalKilograms(profile);
  const isAdult = age !== null && age >= ADULT_AGE;
  const ratio =
    heightCm === null || waistCm === undefined ? null : waistToHeight(waistCm, heightCm);
  const numbers: BodyNumbers = {
    missing: missingDetails(facts),
    isChild: age !== null && !isAdult,
    bmi: null,
    healthyWeightKg: isAdult && heightCm !== null ? healthyWeightRange(heightCm) : null,
    calories: null,
    proteinGrams: null,
    isGoalTooLow: isAdult && heightCm !== null && goalKg !== null && isGoalTooLow(goalKg, heightCm),
    waist: isAdult && ratio !== null ? { ratio, class: classifyWaist(ratio) } : null,
  };
  if (!isAdult || heightCm === null || weightKg === undefined) return numbers;
  const bmi = bodyMassIndex(weightKg, heightCm);
  return {
    ...numbers,
    bmi: { value: bmi, class: classifyBmi(bmi) },
    calories: caloriesFor(profile, weightKg, heightCm, age),
    proteinGrams: suggestedProtein(weightKg, heightCm),
  };
}
