// Copied from apps/web/src/features/body/labels.ts. Keep the two the same; share them on a third copy.

import type { Aim, BmiClass, WaistClass } from "./calculations";
import type { ActivityLevel, Sex } from "./types";

export const SEX_LABELS: Record<Sex, string> = { FEMALE: "Female", MALE: "Male" };

export const ACTIVITY_LABELS: Record<ActivityLevel, string> = {
  SEDENTARY: "Mostly sitting",
  LIGHT: "Light: exercise 1–3 days a week",
  MODERATE: "Moderate: exercise 3–5 days a week",
  ACTIVE: "Active: exercise 6–7 days a week",
  VERY_ACTIVE: "Very active: hard daily training or physical work",
};

export const BMI_LABELS: Record<BmiClass, string> = {
  UNDER: "Below the healthy range",
  HEALTHY: "In the healthy range",
  OVER: "Above the healthy range",
  OBESE: "Well above the healthy range",
};

export const WAIST_LABELS: Record<WaistClass, string> = {
  LOW: "Below the healthy range",
  HEALTHY: "In the healthy range",
  INCREASED: "Above the healthy range",
  HIGH: "Well above the healthy range",
};

export const AIM_LABELS: Record<Aim, string> = {
  LOSE: "To lose weight slowly",
  KEEP: "To keep your weight",
  GAIN: "To gain weight slowly",
};
