import type { BodyProfile } from "@/features/body/types";

export const EMPTY_BODY_PROFILE: BodyProfile = {
  heightMillimeters: null,
  birthDate: null,
  sex: null,
  activityLevel: null,
  goalWeightGrams: null,
};

export const FILLED_BODY_PROFILE: BodyProfile = {
  heightMillimeters: 1750,
  birthDate: "1996-05-10",
  sex: "MALE",
  activityLevel: "MODERATE",
  goalWeightGrams: 75_000,
};
