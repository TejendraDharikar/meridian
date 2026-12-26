import { describe, expect, it } from "vitest";
import { ageOn, buildBodyNumbers } from "@/features/body/body-numbers";
import type { BodyProfile } from "@/features/body/types";
import { EMPTY_BODY_PROFILE, FILLED_BODY_PROFILE } from "@tests/support/body-fixtures";

const TODAY = "2026-12-28";

function build(profile: Partial<BodyProfile>, weightKg: number | undefined = 80, waistCm = 85) {
  return buildBodyNumbers({
    profile: { ...FILLED_BODY_PROFILE, ...profile },
    weightKg,
    waistCm,
    today: TODAY,
  });
}

describe("ageOn", () => {
  it("counts a year on the birthday, not before", () => {
    expect(ageOn("2008-12-28", TODAY)).toBe(18);
    expect(ageOn("2008-12-29", TODAY)).toBe(17);
    expect(ageOn("2008-02-29", "2026-02-28")).toBe(17);
    expect(ageOn("2008-02-29", "2026-03-01")).toBe(18);
  });
});

describe("buildBodyNumbers", () => {
  it("works everything out for an adult with every detail", () => {
    const numbers = build({});

    expect(numbers.missing).toEqual([]);
    expect(numbers.bmi).toEqual({ value: expect.closeTo(26.12, 2) as number, class: "OVER" });
    expect(numbers.calories).toMatchObject({ aim: "LOSE" });
    expect(numbers.waist).toEqual({ ratio: 0.49, class: "HEALTHY" });
  });

  it("names what is missing and guesses nothing", () => {
    const numbers = buildBodyNumbers({
      profile: EMPTY_BODY_PROFILE,
      weightKg: undefined,
      waistCm: undefined,
      today: TODAY,
    });

    expect(numbers.missing).toEqual(["weight", "height", "birth date", "sex", "activity level"]);
    expect(numbers).toMatchObject({ bmi: null, calories: null, proteinGrams: null, waist: null });
  });

  it("shows BMI without the sex, which only calories need", () => {
    const numbers = build({ sex: null });

    expect(numbers.bmi).not.toBeNull();
    expect(numbers.calories).toBeNull();
    expect(numbers.missing).toEqual(["sex"]);
  });

  it("shows no adult numbers to a child, nor before the age is known", () => {
    const child = build({ birthDate: "2010-01-01" });
    expect(child.isChild).toBe(true);
    expect(child).toMatchObject({ bmi: null, calories: null, healthyWeightKg: null, waist: null });

    const unknown = build({ birthDate: null });
    expect(unknown.isChild).toBe(false);
    expect(unknown.bmi).toBeNull();
  });

  it("does not suggest eating less for a goal below the healthy range", () => {
    const numbers = build({ goalWeightGrams: 45_000 });

    expect(numbers.isGoalTooLow).toBe(true);
    expect(numbers.calories?.aim).toBe("KEEP");
    expect(numbers.calories?.suggested).toBe(numbers.calories?.daily);
  });
});
