// Copied from apps/web/src/features/body/profile-form-schema.ts. Keep the two the same; share them on a third copy.

import { z } from "zod";
import type { CalendarDate } from "@/lib/dates";
import { isCalendarDate } from "@/lib/dates";
import type { ActivityLevel, BodyProfile, Sex } from "./types";

// Mirror BodyProfile in openapi.yaml; the API enforces them too.
const HEIGHT_CM = { min: 50, max: 250 };
const GOAL_KG = { min: 20, max: 400 };
const EARLIEST_BIRTH_DATE: CalendarDate = "1900-01-01";
const MILLIMETERS_PER_CENTIMETER = 10;
const GRAMS_PER_KILOGRAM = 1000;

export const SEXES = ["FEMALE", "MALE"] as const satisfies readonly Sex[];
export const ACTIVITY_LEVELS = [
  "SEDENTARY",
  "LIGHT",
  "MODERATE",
  "ACTIVE",
  "VERY_ACTIVE",
] as const satisfies readonly ActivityLevel[];

/** A typed number in small whole units, null when blank, undefined when it is not usable. */
function parseMeasure(text: string, range: { min: number; max: number }, scale: number) {
  // Some phone keyboards offer only a comma as the decimal separator.
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return null;
  const value = Number(trimmed);
  return value >= range.min && value <= range.max ? Math.round(value * scale) : undefined;
}

const parseHeight = (text: string) => parseMeasure(text, HEIGHT_CM, MILLIMETERS_PER_CENTIMETER);
const parseGoal = (text: string) => parseMeasure(text, GOAL_KG, GRAMS_PER_KILOGRAM);

/** Every field may stay blank: numbers that need it are then left out. */
export function profileFormSchema(today: CalendarDate) {
  return z.object({
    height: z
      .string()
      .refine((text) => parseHeight(text) !== undefined, "Enter a height from 50 to 250 cm"),
    birthDate: z
      .string()
      .refine(
        (text) =>
          text === "" || (isCalendarDate(text) && text >= EARLIEST_BIRTH_DATE && text <= today),
        "Enter a date between 1900 and today",
      ),
    sex: z.enum(["", ...SEXES]),
    activityLevel: z.enum(["", ...ACTIVITY_LEVELS]),
    goalWeight: z
      .string()
      .refine((text) => parseGoal(text) !== undefined, "Enter a weight from 20 to 400 kg"),
  });
}

export type ProfileFormValues = z.infer<ReturnType<typeof profileFormSchema>>;

export function toFormValues(profile: BodyProfile): ProfileFormValues {
  const { heightMillimeters, goalWeightGrams } = profile;
  return {
    height:
      heightMillimeters === null ? "" : String(heightMillimeters / MILLIMETERS_PER_CENTIMETER),
    birthDate: profile.birthDate ?? "",
    sex: profile.sex ?? "",
    activityLevel: profile.activityLevel ?? "",
    goalWeight: goalWeightGrams === null ? "" : String(goalWeightGrams / GRAMS_PER_KILOGRAM),
  };
}

export function toProfile(values: ProfileFormValues): BodyProfile {
  return {
    heightMillimeters: parseHeight(values.height) ?? null,
    birthDate: values.birthDate || null,
    sex: values.sex || null,
    activityLevel: values.activityLevel || null,
    goalWeightGrams: parseGoal(values.goalWeight) ?? null,
  };
}
