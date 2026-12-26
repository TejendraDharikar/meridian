import { describe, expect, it } from "vitest";
import {
  addExercise,
  addSet,
  changeSet,
  countDoneSets,
  draftFromWorkout,
  draftMinutes,
  hasInvalidDoneSet,
  parseDraft,
  removeExercise,
  removeSet,
  startDraft,
  plannedAmountOf,
  startRest,
  startTiming,
  stopTiming,
  suggestSets,
  toWorkoutDetails,
  type WorkoutDraft,
} from "@/features/gym/workout-draft";
import { makeExercise, makeTemplate, makeWorkout, strengthSet } from "@tests/support/gym-fixtures";

const NOW = Date.parse("2026-11-28T04:00:00Z");
const MINUTE_MS = 60_000;
const bench = makeExercise();
const row = makeExercise({ name: "Row", muscleGroup: "BACK" });
const exerciseById = new Map([bench, row].map((exercise) => [exercise.id, exercise]));

function setsOf(draft: WorkoutDraft, exerciseId: string) {
  return draft.exercises.find((exercise) => exercise.exerciseId === exerciseId)?.sets ?? [];
}

function keyOf(draft: WorkoutDraft, exerciseId: string, index: number): string {
  return setsOf(draft, exerciseId)[index]?.key ?? "";
}

function benchDraft(): WorkoutDraft {
  return addExercise(startDraft("2026-11-28", NOW), bench.id);
}

describe("workout draft", () => {
  it("starts with a template's exercises and set counts", () => {
    const draft = startDraft(
      "2026-11-28",
      NOW,
      makeTemplate({ exercises: [{ exerciseId: bench.id, setCount: 4 }] }),
    );

    expect(draft.name).toBe("Push day");
    expect(setsOf(draft, bench.id)).toHaveLength(4);
    expect(countDoneSets(draft)).toBe(0);
  });

  it("adds an exercise once, and adds and removes sets", () => {
    let draft = addExercise(benchDraft(), bench.id);
    expect(draft.exercises).toHaveLength(1);

    draft = addSet(draft, bench.id);
    expect(setsOf(draft, bench.id)).toHaveLength(4);
    draft = removeSet(draft, bench.id, keyOf(draft, bench.id, 0));
    expect(setsOf(draft, bench.id)).toHaveLength(3);
    expect(removeExercise(draft, bench.id).exercises).toEqual([]);
  });

  it("suggests last time's sets, then what was done in the set above", () => {
    const draft = benchDraft();
    const lastTime = [
      { amount: "8", load: "60" },
      { amount: "6", load: "65" },
    ];

    expect(suggestSets(setsOf(draft, bench.id), lastTime)).toEqual([
      lastTime[0],
      lastTime[1],
      lastTime[1],
    ]);

    const heavier = { amount: "5", load: "70" };
    const ticked = changeSet(draft, bench.id, keyOf(draft, bench.id, 0), {
      ...heavier,
      isDone: true,
    });
    expect(suggestSets(setsOf(ticked, bench.id), lastTime)).toEqual([
      lastTime[0],
      heavier,
      heavier,
    ]);
    expect(suggestSets(setsOf(draft, bench.id), [])).toEqual([undefined, undefined, undefined]);
  });

  it("saves only ticked sets and exercises that have one", () => {
    let draft = addExercise(benchDraft(), row.id);
    draft = changeSet(draft, bench.id, keyOf(draft, bench.id, 0), {
      amount: "8",
      load: "60",
      isDone: true,
    });
    draft = changeSet(draft, bench.id, keyOf(draft, bench.id, 1), { amount: "8", load: "60" });

    expect(toWorkoutDetails({ ...draft, name: "  ", notes: " " }, exerciseById, 30)).toEqual({
      date: "2026-11-28",
      name: "Workout",
      minutes: 30,
      notes: null,
      exercises: [{ exerciseId: bench.id, sets: [strengthSet(8, 60_000)] }],
    });
  });

  it("notices a ticked set that was edited into something invalid", () => {
    const draft = benchDraft();
    const key = keyOf(draft, bench.id, 0);
    const ticked = changeSet(draft, bench.id, key, { amount: "8", load: "60", isDone: true });

    expect(hasInvalidDoneSet(ticked, exerciseById)).toBe(false);
    expect(hasInvalidDoneSet(changeSet(ticked, bench.id, key, { amount: "" }), exerciseById)).toBe(
      true,
    );
  });

  it("uses the time since the start unless minutes were typed", () => {
    const draft = benchDraft();
    const later = NOW + 42 * MINUTE_MS;

    expect(draftMinutes(draft, later)).toBe(42);
    expect(draftMinutes(draft, NOW)).toBe(1);
    expect(draftMinutes({ ...draft, minutes: "30" }, later)).toBe(30);
    expect(draftMinutes({ ...draft, minutes: "half an hour" }, later)).toBeNull();
    expect(draftMinutes({ ...draft, minutes: "-1" }, later)).toBeNull();
  });

  it("rests from the moment a set is ticked", () => {
    expect(startRest({ ...benchDraft(), restSeconds: 60 }, NOW).restEndsAt).toBe(NOW + MINUTE_MS);
  });

  it("opens a saved workout with every set ticked, and saves it back unchanged", () => {
    const workout = makeWorkout({
      notes: "Felt strong",
      exercises: [{ exerciseId: bench.id, sets: [strengthSet(8, 60_000), strengthSet(6, 62_500)] }],
    });
    const draft = draftFromWorkout(workout, exerciseById, NOW);

    expect(draft).toMatchObject({ id: workout.id, isEditing: true });
    expect(toWorkoutDetails(draft, exerciseById, draftMinutes(draft, NOW) ?? 0)).toEqual({
      date: workout.date,
      name: workout.name,
      minutes: workout.minutes,
      notes: workout.notes,
      exercises: workout.exercises,
    });
  });

  it("times one set at a time, and stopping writes the time on it", () => {
    const draft = startRest(benchDraft(), NOW);
    const [first, second] = [keyOf(draft, bench.id, 0), keyOf(draft, bench.id, 1)];

    const timing = startTiming(draft, first, NOW);
    expect(timing).toMatchObject({ timing: { setKey: first }, restEndsAt: null });
    const next = startTiming(timing, second, NOW + 75_000);
    expect(setsOf(next, bench.id)[0]?.time).toBe("1:15");
    const stopped = stopTiming(next, NOW + 75_000);
    // A set takes at least a second.
    expect(setsOf(stopped, bench.id)[1]?.time).toBe("0:01");
    expect(stopped.timing).toBeNull();
  });

  it("saves a set's time, and keeps it when the workout is opened again", () => {
    const timed = { ...strengthSet(8, 60_000), durationSeconds: 45 };
    const workout = makeWorkout({ exercises: [{ exerciseId: bench.id, sets: [timed] }] });

    const draft = draftFromWorkout(workout, exerciseById, NOW);

    expect(setsOf(draft, bench.id)[0]?.time).toBe("0:45");
    expect(toWorkoutDetails(draft, exerciseById, 45).exercises).toEqual(workout.exercises);
  });

  it("suggests the template's reps with last time's weight", () => {
    const template = makeTemplate({
      exercises: [{ exerciseId: bench.id, setCount: 1, targetReps: 10, targetSeconds: 90 }],
    });
    const [planned] = startDraft("2026-11-28", NOW, template).exercises;
    if (!planned) throw new Error("The template's exercise is missing");

    const reps = plannedAmountOf(planned, "STRENGTH");
    expect(suggestSets(planned.sets, [{ amount: "8", load: "60" }], reps)).toEqual([
      { amount: "10", load: "60" },
    ]);
    // Cardio is planned by time, and its first field is minutes.
    expect(plannedAmountOf(planned, "CARDIO")).toBe("1.5");
  });

  it("opens a workout in progress saved before sets had a time", () => {
    const old = {
      ...benchDraft(),
      timing: undefined,
      exercises: [
        { exerciseId: bench.id, sets: [{ key: "a", amount: "8", load: "60", isDone: true }] },
      ],
    };

    expect(parseDraft(old)).toMatchObject({
      timing: null,
      exercises: [{ targetReps: null, sets: [{ key: "a", amount: "8", time: "" }] }],
    });
  });

  it("ignores a saved draft it cannot read", () => {
    const draft = benchDraft();

    expect(parseDraft(JSON.parse(JSON.stringify(draft)))).toEqual(draft);
    expect(parseDraft({ name: "Old format" })).toBeNull();
    expect(parseDraft(null)).toBeNull();
  });
});
