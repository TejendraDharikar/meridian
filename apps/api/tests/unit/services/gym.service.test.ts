import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import type { ExerciseRecord } from "../../../src/repositories/exercise.repository.js";
import type { NewWorkout } from "../../../src/repositories/workout.repository.js";
import { DEFAULT_EXERCISES } from "../../../src/services/default-exercises.js";
import { ExerciseService } from "../../../src/services/exercise.service.js";
import { GymTrendService } from "../../../src/services/gym-trend.service.js";
import { WorkoutTemplateService } from "../../../src/services/workout-template.service.js";
import { WorkoutService } from "../../../src/services/workout.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryExerciseRepository } from "../../support/fakes/in-memory-exercise.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";
import { InMemoryWorkoutTemplateRepository } from "../../support/fakes/in-memory-workout-template.repository.js";
import { InMemoryWorkoutRepository } from "../../support/fakes/in-memory-workout.repository.js";
import { cardioSet, repsSet } from "../../support/gym-sets.js";

// 20:00 UTC on Saturday is already Sunday 29 November in Kathmandu (UTC+05:45).
const NOW = new Date("2026-11-28T20:00:00Z");
const TODAY = "2026-11-29";
const CLIENT_ID = "0194f0c2-0000-7000-8000-000000000001";

let exerciseRepository: InMemoryExerciseRepository;
let exercises: ExerciseService;
let workouts: WorkoutService;
let templates: WorkoutTemplateService;
let trends: GymTrendService;
let userId: string;
let otherUserId: string;
let bench: ExerciseRecord;
let pullUp: ExerciseRecord;
let running: ExerciseRecord;

beforeEach(async () => {
  const users = new InMemoryUserRepository();
  const clock = new FakeClock(NOW);
  exerciseRepository = new InMemoryExerciseRepository();
  const workoutRepository = new InMemoryWorkoutRepository(exerciseRepository);
  exercises = new ExerciseService(exerciseRepository, workoutRepository);
  workouts = new WorkoutService({
    workouts: workoutRepository,
    exercises: exerciseRepository,
    users,
    clock,
  });
  templates = new WorkoutTemplateService(
    new InMemoryWorkoutTemplateRepository(),
    exerciseRepository,
  );
  trends = new GymTrendService({ workouts: workoutRepository, users, clock });
  userId = (await users.create({ email: "a@b.test", displayName: "A", timeZone: "Asia/Kathmandu" }))
    .id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C" })).id;
  bench = await exercises.create(userId, {
    name: " Bench press ",
    kind: "STRENGTH",
    muscleGroup: "CHEST",
  });
  pullUp = await exercises.create(userId, {
    name: "Pull-up",
    kind: "BODYWEIGHT",
    muscleGroup: "BACK",
  });
  running = await exercises.create(userId, {
    name: "Running",
    kind: "CARDIO",
    muscleGroup: "LEGS",
  });
});

function workout(overrides: Partial<NewWorkout> = {}): NewWorkout {
  return {
    date: TODAY,
    name: "Push day",
    minutes: 45,
    notes: null,
    exercises: [{ exerciseId: bench.id, sets: [repsSet(5, 60)] }],
    ...overrides,
  };
}

async function fieldPaths(action: Promise<unknown>): Promise<string[]> {
  const error: unknown = await action.catch((reason: unknown) => reason);
  if (!(error instanceof ValidationError)) throw new Error("Expected a ValidationError");
  return error.fieldErrors.map((field) => field.path);
}

describe("ExerciseService", () => {
  it("trims names and refuses blank and duplicate ones", async () => {
    expect(bench.name).toBe("Bench press");
    await expect(exercises.update(userId, bench.id, { name: "  " })).rejects.toThrow(
      ValidationError,
    );
    await expect(exercises.update(userId, bench.id, { name: "pull-UP" })).rejects.toThrow(
      ConflictError,
    );
  });

  it("gives the starter list once, keeping exercises the user already has", async () => {
    await exercises.createDefaults(userId);
    await exercises.createDefaults(userId);

    expect(await exercises.list(userId)).toHaveLength(DEFAULT_EXERCISES.length);
  });

  it("answers not found for another user's exercise", async () => {
    await expect(exercises.update(otherUserId, bench.id, { name: "X" })).rejects.toThrow(
      NotFoundError,
    );
    await expect(exercises.delete(otherUserId, bench.id)).rejects.toThrow(NotFoundError);
    await expect(exercises.getProgress(otherUserId, bench.id)).rejects.toThrow(NotFoundError);
  });
});

describe("WorkoutService", () => {
  it("saves once per device-made ID", async () => {
    const first = await workouts.create(userId, { id: CLIENT_ID, ...workout() });
    const retry = await workouts.create(userId, { id: CLIENT_ID, ...workout({ name: "Again" }) });

    expect(first.isNew).toBe(true);
    expect(retry).toMatchObject({ isNew: false, record: { name: "Push day" } });
    expect((await workouts.list(userId, { limit: 10 })).items).toHaveLength(1);
  });

  it("accepts the user's today and refuses tomorrow", async () => {
    await expect(workouts.create(userId, workout())).resolves.toMatchObject({ isNew: true });
    expect(await fieldPaths(workouts.create(userId, workout({ date: "2026-11-30" })))).toEqual([
      "/body/date",
    ]);
  });

  it("refuses sets that do not fit the exercise's kind", async () => {
    const listed = [
      { exerciseId: bench.id, sets: [repsSet(5, 60), repsSet(5)] },
      { exerciseId: pullUp.id, sets: [repsSet(8), cardioSet(5)] },
      { exerciseId: running.id, sets: [cardioSet(20, 5_000), repsSet(3)] },
    ];

    expect(await fieldPaths(workouts.create(userId, workout({ exercises: listed })))).toEqual([
      "/body/exercises/0/sets/1/weightGrams",
      "/body/exercises/1/sets/1/reps",
      "/body/exercises/2/sets/1/durationSeconds",
      "/body/exercises/2/sets/1/reps",
    ]);
  });

  it("keeps how long a set of reps took", async () => {
    const timed = { ...repsSet(5, 60), durationSeconds: 45 };
    const { record } = await workouts.create(
      userId,
      workout({ exercises: [{ exerciseId: bench.id, sets: [timed] }] }),
    );

    expect(record.exercises[0]?.sets).toEqual([timed]);
  });

  it("refuses an exercise listed twice or belonging to someone else", async () => {
    const theirs = await exercises.create(otherUserId, {
      name: "Squat",
      kind: "STRENGTH",
      muscleGroup: "LEGS",
    });
    const sets = [repsSet(5, 60)];
    const listed = [bench.id, bench.id, theirs.id].map((exerciseId) => ({ exerciseId, sets }));

    expect(await fieldPaths(workouts.create(userId, workout({ exercises: listed })))).toEqual([
      "/body/exercises/1/exerciseId",
      "/body/exercises/2/exerciseId",
    ]);
  });

  it("pages newest first, and stores blank notes as none", async () => {
    for (const date of ["2026-11-25", "2026-11-27", "2026-11-26"]) {
      await workouts.create(userId, workout({ date, notes: "  " }));
    }
    const first = await workouts.list(userId, { limit: 2 });
    const second = await workouts.list(userId, { limit: 2, cursor: first.nextCursor ?? "" });

    expect(first.items.map((item) => item.date)).toEqual(["2026-11-27", "2026-11-26"]);
    expect(first.items[0]?.notes).toBeNull();
    expect(second.items.map((item) => item.date)).toEqual(["2026-11-25"]);
    expect(second.nextCursor).toBeNull();
  });

  it("answers not found when replacing or deleting another user's workout", async () => {
    const { record } = await workouts.create(userId, workout());

    await expect(workouts.delete(otherUserId, record.id)).rejects.toThrow(NotFoundError);
    await expect(workouts.replace(userId, "missing", workout())).rejects.toThrow(NotFoundError);
  });
});

describe("WorkoutTemplateService", () => {
  it("saves exercises in order and refuses unknown ones and duplicate names", async () => {
    const listed = [
      { exerciseId: pullUp.id, setCount: 3 },
      { exerciseId: bench.id, setCount: 5 },
    ];
    const saved = await templates.create(userId, { name: " Upper ", exercises: listed });

    expect(saved).toMatchObject({ name: "Upper", exercises: listed });
    await expect(templates.create(userId, { name: "upper", exercises: listed })).rejects.toThrow(
      ConflictError,
    );
    const unknown = { name: "New", exercises: [{ exerciseId: "missing", setCount: 1 }] };
    await expect(templates.create(userId, unknown)).rejects.toThrow(ValidationError);
    await expect(
      templates.replace(userId, "missing", { name: "New", exercises: listed }),
    ).rejects.toThrow(NotFoundError);
    await expect(templates.delete(otherUserId, saved.id)).rejects.toThrow(NotFoundError);
  });
});

describe("WorkoutTemplateService: planned sets", () => {
  it("keeps planned reps and time, and refuses planned reps for cardio", async () => {
    const planned = { exerciseId: bench.id, setCount: 3, targetReps: 10, targetSeconds: 45 };
    const run = { exerciseId: running.id, setCount: 1, targetSeconds: 1200 };
    const saved = await templates.create(userId, { name: "Mixed", exercises: [planned, run] });
    expect(saved.exercises).toEqual([planned, { ...run, targetReps: null }]);

    const wrong = { name: "Wrong", exercises: [planned, { ...run, targetReps: 5 }] };
    expect(await fieldPaths(templates.create(userId, wrong))).toEqual([
      "/body/exercises/1/targetReps",
    ]);
  });
});

describe("GymTrendService", () => {
  it("adds up each week from Monday to Sunday, empty weeks included", async () => {
    const legs = [{ exerciseId: running.id, sets: [cardioSet(20)] }];
    await workouts.create(userId, workout({ date: "2026-11-23" }));
    await workouts.create(userId, workout({ date: TODAY, minutes: 30, exercises: legs }));
    await workouts.create(userId, workout({ date: "2026-11-15" }));
    await workouts.create(userId, workout({ date: "2026-11-01" }));

    const trend = await trends.getTrend(userId, 3);

    expect(trend.weeks).toEqual([
      { weekStart: "2026-11-09", workouts: 1, minutes: 45, sets: 1, volumeGrams: 300_000 },
      { weekStart: "2026-11-16", workouts: 0, minutes: 0, sets: 0, volumeGrams: 0 },
      { weekStart: "2026-11-23", workouts: 2, minutes: 75, sets: 2, volumeGrams: 300_000 },
    ]);
    expect(trend.muscleGroups).toEqual([
      { muscleGroup: "CHEST", sets: 2 },
      { muscleGroup: "LEGS", sets: 1 },
    ]);
  });
});
