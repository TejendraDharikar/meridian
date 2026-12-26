import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import type { Schemas } from "../../src/http/contract-types.js";
import { addDays, todayInTimeZone } from "../../src/lib/calendar-date.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { cardioSet, repsSet } from "../support/gym-sets.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const CLIENT_ID = "0194f0c2-0000-7000-8000-0000000000aa";
const PARALLEL_SAVES = 5;

type Method = "get" | "post" | "put" | "patch" | "delete";

let prisma: PrismaClient;
let app: Express;
let services: AppServices;
let asha: SignedInUser;
let bina: SignedInUser;
let today: string;
let bench: Schemas["Exercise"];
let running: Schemas["Exercise"];

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  ({ app, services } = createIntegrationApp(prisma));
  asha = await createSignedInUser(prisma, services, "asha@example.com");
  bina = await createSignedInUser(prisma, services, "bina@example.com");
  today = todayInTimeZone("Asia/Kathmandu");
  bench = await addExercise("Bench press", "STRENGTH", "CHEST");
  running = await addExercise("Running", "CARDIO", "LEGS");
});

function send(user: SignedInUser, method: Method, path: string, body?: object) {
  return request(app)[method](path).set("Cookie", user.cookie).send(body);
}

async function addExercise(name: string, kind: string, muscleGroup: string) {
  const response = await send(asha, "post", "/v1/exercises", { name, kind, muscleGroup });
  expect(response.status).toBe(201);
  return readBody(response, "Exercise");
}

function workoutBody(overrides: object = {}) {
  return {
    date: today,
    name: "Push day",
    minutes: 50,
    notes: null,
    exercises: [
      { exerciseId: running.id, sets: [cardioSet(10, 2_000)] },
      { exerciseId: bench.id, sets: [repsSet(8, 60), repsSet(5, 72.5)] },
    ],
    ...overrides,
  };
}

async function addWorkout(overrides: object = {}) {
  const response = await send(asha, "post", "/v1/workouts", workoutBody(overrides));
  expect(response.status).toBe(201);
  return readBody(response, "Workout");
}

describe("exercises", () => {
  it("keeps the usual sets, reps and time, and clears them with null", async () => {
    expect(bench).toMatchObject({ targetSets: null, targetReps: null, targetSeconds: null });
    const plan = { targetSets: 4, targetReps: 8, targetSeconds: 45 };
    const path = `/v1/exercises/${bench.id}`;
    const planned = readBody(await send(asha, "patch", path, plan).expect(200), "Exercise");
    expect(planned).toMatchObject({ ...plan, name: "Bench press" });

    const cleared = await send(asha, "patch", path, { targetReps: null }).expect(200);
    expect(readBody(cleared, "Exercise")).toMatchObject({ ...plan, targetReps: null });

    const row = { name: "Row", kind: "STRENGTH", muscleGroup: "BACK", ...plan };
    const created = await send(asha, "post", "/v1/exercises", row).expect(201);
    expect(readBody(created, "Exercise")).toMatchObject(row);
  });

  it("refuses reps for cardio, and sets or reps out of range", async () => {
    const swim = { name: "Swim", kind: "CARDIO", muscleGroup: "FULL_BODY" };
    await send(asha, "post", "/v1/exercises", { ...swim, targetReps: 5 }).expect(400);
    await send(asha, "patch", `/v1/exercises/${running.id}`, { targetReps: 5 }).expect(400);
    await send(asha, "patch", `/v1/exercises/${running.id}`, { targetSeconds: 1200 }).expect(200);
    await send(asha, "patch", `/v1/exercises/${bench.id}`, { targetSets: 0 }).expect(400);
    await send(asha, "patch", `/v1/exercises/${bench.id}`, { targetReps: 1001 }).expect(400);
  });

  it("lists by name, renames, and deletes one that no workout uses", async () => {
    await send(asha, "patch", `/v1/exercises/${bench.id}`, { name: "Zercher squat" }).expect(200);
    const list = readBody(await send(asha, "get", "/v1/exercises").expect(200), "ExerciseList");
    expect(list.items.map((item) => item.name)).toEqual(["Running", "Zercher squat"]);

    await send(asha, "delete", `/v1/exercises/${bench.id}`).expect(204);
    await send(asha, "delete", `/v1/exercises/${bench.id}`).expect(404);
  });

  it("returns 409 for a duplicate name in another case, and 400 for bad input", async () => {
    const body = { name: "BENCH press", kind: "STRENGTH", muscleGroup: "CHEST" };
    await send(asha, "post", "/v1/exercises", body).expect(409);
    await send(asha, "patch", `/v1/exercises/${running.id}`, { name: "bench press" }).expect(409);
    await send(asha, "post", "/v1/exercises", { ...body, name: "  " }).expect(400);
    await send(asha, "post", "/v1/exercises", { ...body, name: "X", kind: "YOGA" }).expect(400);
    await send(asha, "patch", `/v1/exercises/${bench.id}`, { kind: "CARDIO" }).expect(400);
  });

  it("returns 409 for deleting one that a workout uses, and keeps the sets", async () => {
    await addWorkout();

    await send(asha, "delete", `/v1/exercises/${bench.id}`).expect(409);
    expect(await prisma.workoutSet.count({ where: { exerciseId: bench.id } })).toBe(2);
  });
});

describe("workouts", () => {
  it("keeps the order of exercises and sets, and adds up the volume", async () => {
    const saved = await addWorkout({ notes: " Felt good " });

    expect(saved.exercises).toEqual(workoutBody().exercises);
    expect(saved.notes).toBe("Felt good");
    expect(saved.volumeGrams).toBe(8 * 60_000 + 5 * 72_500);
  });

  it("saves once per device-made ID, also when retries overlap", async () => {
    const statuses = await Promise.all(
      Array.from({ length: PARALLEL_SAVES }, async () => {
        const response = await send(asha, "post", "/v1/workouts", workoutBody({ id: CLIENT_ID }));
        return response.status;
      }),
    );

    expect(statuses.filter((status) => status === 201)).toHaveLength(1);
    expect(statuses.filter((status) => status === 200)).toHaveLength(PARALLEL_SAVES - 1);
    expect(await prisma.workout.count()).toBe(1);
    expect(await prisma.workoutSet.count()).toBe(3);
  });

  it("pages newest first, with two workouts on one day", async () => {
    const older = await addWorkout({ date: addDays(today, -3) });
    const first = await addWorkout({ date: addDays(today, -1) });
    const second = await addWorkout({ date: addDays(today, -1) });

    const ids: string[] = [];
    let cursor: string | null = null;
    do {
      const query: string = cursor ? `&cursor=${encodeURIComponent(cursor)}` : "";
      const response = await send(asha, "get", `/v1/workouts?limit=1${query}`).expect(200);
      const page = readBody(response, "WorkoutPage");
      ids.push(...page.items.map((item) => item.id));
      cursor = page.nextCursor;
    } while (cursor);

    expect(ids).toEqual([second.id, first.id, older.id]);
  });

  it("replaces a workout with its sets, and deletes it", async () => {
    const saved = await addWorkout();
    const change = workoutBody({
      name: "Short one",
      exercises: [{ exerciseId: bench.id, sets: [repsSet(3, 80)] }],
    });

    const response = await send(asha, "put", `/v1/workouts/${saved.id}`, change).expect(200);
    expect(readBody(response, "Workout")).toMatchObject({
      name: "Short one",
      exercises: change.exercises,
    });
    expect(await prisma.workoutSet.count()).toBe(1);

    await send(asha, "delete", `/v1/workouts/${saved.id}`).expect(204);
    expect(await prisma.workoutSet.count()).toBe(0);
  });

  it("returns 400 for tomorrow, no exercises, and a set that does not fit the kind", async () => {
    const tomorrow = workoutBody({ date: addDays(today, 1) });
    await send(asha, "post", "/v1/workouts", tomorrow).expect(400);
    await send(asha, "post", "/v1/workouts", workoutBody({ exercises: [] })).expect(400);
    const wrongSet = [{ exerciseId: running.id, sets: [repsSet(5, 20)] }];
    await send(asha, "post", "/v1/workouts", workoutBody({ exercises: wrongSet })).expect(400);
    await send(asha, "get", "/v1/workouts?cursor=nonsense").expect(400);
  });

  it("hides one user's gym from another, and needs a session", async () => {
    const saved = await addWorkout();
    const list = readBody(await send(bina, "get", "/v1/workouts").expect(200), "WorkoutPage");
    expect(list.items).toEqual([]);

    const theirs = workoutBody({ exercises: [{ exerciseId: bench.id, sets: [repsSet(1, 1)] }] });
    await send(bina, "post", "/v1/workouts", theirs).expect(400);
    await send(bina, "delete", `/v1/workouts/${saved.id}`).expect(404);
    await send(bina, "get", `/v1/exercises/${bench.id}/progress`).expect(404);
    await send(bina, "patch", `/v1/exercises/${bench.id}`, { name: "Mine" }).expect(404);
    for (const path of ["exercises", "workouts", "workout-templates", "gym/trend"]) {
      await request(app).get(`/v1/${path}`).expect(401);
    }
  });

  it("removes everything when the account is deleted", async () => {
    await addWorkout();

    await prisma.user.delete({ where: { id: asha.userId } });

    expect(await prisma.workoutSet.count()).toBe(0);
    expect(await prisma.exercise.count()).toBe(0);
  });
});

describe("progress and trend", () => {
  it("reports last time, records and points for an exercise", async () => {
    await addWorkout({ date: addDays(today, -7) });
    await addWorkout({ exercises: [{ exerciseId: bench.id, sets: [repsSet(6, 65)] }] });

    const response = await send(asha, "get", `/v1/exercises/${bench.id}/progress`).expect(200);
    const progress = readBody(response, "ExerciseProgress");

    expect(progress.lastWorkout).toEqual({ date: today, sets: [repsSet(6, 65)] });
    expect(progress.records).toMatchObject({ heaviestWeightGrams: 72_500, mostReps: 8 });
    expect(progress.points.map((point) => point.topWeightGrams)).toEqual([72_500, 65_000]);
  });

  it("adds up the weeks and muscle groups, and refuses other lengths", async () => {
    await addWorkout();

    const response = await send(asha, "get", "/v1/gym/trend?weeks=12").expect(200);
    const trend = readBody(response, "GymTrend");

    expect(trend.weeks).toHaveLength(12);
    expect(trend.weeks.at(-1)).toMatchObject({ workouts: 1, minutes: 50, sets: 3 });
    expect(trend.muscleGroups).toEqual([
      { muscleGroup: "CHEST", sets: 2 },
      { muscleGroup: "LEGS", sets: 1 },
    ]);
    await send(asha, "get", "/v1/gym/trend?weeks=9").expect(400);
  });
});

describe("workout templates", () => {
  it("creates, replaces, lists and deletes, and drops a deleted exercise", async () => {
    const body = {
      name: "Upper",
      exercises: [
        { exerciseId: running.id, setCount: 1, targetReps: null, targetSeconds: 1200 },
        { exerciseId: bench.id, setCount: 4, targetReps: 10, targetSeconds: 45 },
      ],
    };
    const created = await send(asha, "post", "/v1/workout-templates", body).expect(201);
    const template = readBody(created, "WorkoutTemplate");
    expect(template.exercises).toEqual(body.exercises);
    await send(asha, "post", "/v1/workout-templates", { ...body, name: "UPPER" }).expect(409);
    // Apps from before planned reps and time leave them out.
    const unplanned = { name: "Plain", exercises: [{ exerciseId: bench.id, setCount: 3 }] };
    const plain = await send(asha, "post", "/v1/workout-templates", unplanned).expect(201);
    const plainTemplate = readBody(plain, "WorkoutTemplate");
    expect(plainTemplate.exercises).toEqual([
      { exerciseId: bench.id, setCount: 3, targetReps: null, targetSeconds: null },
    ]);
    await send(asha, "delete", `/v1/workout-templates/${plainTemplate.id}`).expect(204);

    const path = `/v1/workout-templates/${template.id}`;
    const reversed = { name: "Upper B", exercises: [...body.exercises].reverse() };
    const replaced = await send(asha, "put", path, reversed).expect(200);
    expect(readBody(replaced, "WorkoutTemplate").exercises).toEqual(reversed.exercises);
    await send(bina, "put", path, reversed).expect(400);
    await send(bina, "delete", path).expect(404);

    await send(asha, "delete", `/v1/exercises/${running.id}`).expect(204);
    const list = readBody(
      await send(asha, "get", "/v1/workout-templates").expect(200),
      "WorkoutTemplateList",
    );
    expect(list.items).toMatchObject([
      { name: "Upper B", exercises: [{ exerciseId: bench.id, setCount: 4 }] },
    ]);
    await send(asha, "delete", path).expect(204);
  });
});

describe("export", () => {
  it("writes one row per set", async () => {
    await addWorkout();

    const response = await send(asha, "get", "/v1/export/workouts").expect(200);

    expect(response.text.split("\r\n").slice(1, 4)).toEqual([
      `${today},Push day,50,Running,1,,,600,2000`,
      `${today},Push day,50,Bench press,1,8,60,,`,
      `${today},Push day,50,Bench press,2,5,72.5,,`,
    ]);
  });
});
