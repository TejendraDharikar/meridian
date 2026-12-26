import { describe, expect, it } from "vitest";
import {
  describeUsualPlan,
  parsePlanFields,
  toPlanFields,
  usualPlan,
  withUsualPlans,
} from "@/features/gym/exercise-plan";
import { addExercise, startDraft } from "@/features/gym/workout-draft";
import type { TemplateExercise } from "@/features/gym/types";
import { makeExercise, makeTemplate } from "@tests/support/gym-fixtures";

const bench = makeExercise({ targetSets: 4, targetReps: 8, targetSeconds: 45 });
const plain = makeExercise({ name: "Row" });

describe("parsePlanFields", () => {
  it("reads back what the form shows", () => {
    expect(toPlanFields(bench)).toEqual({ sets: "4", reps: "8", time: "0:45" });
    expect(parsePlanFields(toPlanFields(bench), "STRENGTH")).toEqual({
      ok: true,
      targets: { targetSets: 4, targetReps: 8, targetSeconds: 45 },
    });
  });

  it("plans nothing when all is blank, and three sets when only reps are typed", () => {
    expect(parsePlanFields(toPlanFields(), "STRENGTH")).toEqual({
      ok: true,
      targets: { targetSets: null, targetReps: null, targetSeconds: null },
    });
    expect(parsePlanFields({ sets: "", reps: "10", time: "" }, "STRENGTH")).toMatchObject({
      targets: { targetSets: 3, targetReps: 10 },
    });
  });

  it("drops reps for cardio, which has none", () => {
    expect(parsePlanFields({ sets: "1", reps: "10", time: "20:00" }, "CARDIO")).toEqual({
      ok: true,
      targets: { targetSets: 1, targetReps: null, targetSeconds: 1200 },
    });
  });

  it("names every wrong field", () => {
    const result = parsePlanFields({ sets: "51", reps: "2.5", time: "1:75" }, "STRENGTH");
    expect(result).toMatchObject({ ok: false });
    expect(Object.keys(result.ok ? {} : result.wrong)).toEqual(["sets", "reps", "time"]);
  });
});

describe("a usual plan", () => {
  it("is described in a few characters, or not at all", () => {
    expect(describeUsualPlan(bench)).toBe("4 × 8 · 0:45");
    expect(describeUsualPlan(makeExercise({ targetSets: 5 }))).toBe("5 sets");
    expect(describeUsualPlan(plain)).toBeNull();
  });

  it("is what the exercise starts with in a workout; without one, three sets", () => {
    const draft = addExercise(addExercise(startDraft("2026-12-26", 0), bench), plain);
    expect(draft.exercises.map(({ sets, targetReps }) => [sets.length, targetReps])).toEqual([
      [4, 8],
      [3, null],
    ]);
  });

  it("fills in a template that only says how many sets, and never replaces its own plan", () => {
    const exerciseById = new Map([bench, plain].map((exercise) => [exercise.id, exercise]));
    const own = { exerciseId: bench.id, setCount: 5, targetReps: 5, targetSeconds: null };
    const filled = (planned: TemplateExercise) =>
      withUsualPlans(makeTemplate({ exercises: [planned] }), exerciseById).exercises[0];

    expect(filled(own)).toEqual(own);
    expect(filled({ ...own, targetReps: null })).toEqual({ ...usualPlan(bench), setCount: 5 });
    expect(filled({ ...own, exerciseId: "deleted" })).toMatchObject({ exerciseId: "deleted" });
  });
});
