import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { addDays, todayInTimeZone } from "../../src/lib/calendar-date.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const BASE = "/v1/routines";
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const PARALLEL_APPLIES = 6;

let prisma: PrismaClient;
let app: Express;
let services: AppServices;
let asha: SignedInUser;
let bina: SignedInUser;
let today: string;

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
});

function postRoutine(user: SignedInUser, body: object = {}) {
  return request(app)
    .post(BASE)
    .set("Cookie", user.cookie)
    .send({ title: "Morning run", weekdays: EVERY_DAY, ...body });
}

async function createRoutine(user: SignedInUser, body: object = {}) {
  return readBody(await postRoutine(user, body).expect(201), "Routine");
}

function apply(user: SignedInUser, date: string) {
  return request(app).post(`${BASE}/apply`).set("Cookie", user.cookie).send({ date });
}

async function activitiesOn(user: SignedInUser, date: string) {
  const response = await request(app)
    .get(`/v1/activities?date=${date}`)
    .set("Cookie", user.cookie)
    .expect(200);
  return readBody(response, "ActivityPage").items;
}

describe("routines", () => {
  it("adds a routine's activity to today and a later day, linked to it, once", async () => {
    const routine = await createRoutine(asha, { minutes: 30, weekdays: [3, 1] });
    expect(routine).toMatchObject({ weekdays: [1, 3], isPaused: false });
    await createRoutine(asha, { title: "Every day" });

    const added = readBody(await apply(asha, today).expect(200), "AppliedRoutines").added;
    expect(added).toBeGreaterThanOrEqual(1);
    expect(readBody(await apply(asha, today).expect(200), "AppliedRoutines").added).toBe(0);

    const items = await activitiesOn(asha, today);
    const everyDay = items.find((item) => item.title === "Every day");
    expect(everyDay?.routineId).not.toBeNull();
    await apply(asha, addDays(today, 1)).expect(200);
    expect((await activitiesOn(asha, addDays(today, 1))).length).toBeGreaterThanOrEqual(1);
  });

  it("adds each routine once even when several applies run at once", async () => {
    await createRoutine(asha);

    await Promise.all(Array.from({ length: PARALLEL_APPLIES }, () => apply(asha, today)));

    expect(await activitiesOn(asha, today)).toHaveLength(1);
  });

  it("does not bring back an activity deleted from a routine", async () => {
    await createRoutine(asha);
    await apply(asha, today).expect(200);
    const [activity] = await activitiesOn(asha, today);
    await request(app)
      .delete(`/v1/activities/${activity?.id ?? ""}`)
      .set("Cookie", asha.cookie)
      .expect(204);

    await apply(asha, today).expect(200);

    expect(await activitiesOn(asha, today)).toEqual([]);
  });

  it("keeps added activities when the routine is deleted", async () => {
    const routine = await createRoutine(asha);
    await apply(asha, today);

    await request(app).delete(`${BASE}/${routine.id}`).set("Cookie", asha.cookie).expect(204);

    const [activity] = await activitiesOn(asha, today);
    expect(activity).toMatchObject({ title: "Morning run", routineId: null });
  });

  it("pauses, resumes and edits a routine", async () => {
    const routine = await createRoutine(asha);
    const path = `${BASE}/${routine.id}`;

    const paused = await request(app).post(`${path}/pause`).set("Cookie", asha.cookie).expect(200);
    expect(readBody(paused, "Routine").isPaused).toBe(true);
    expect(readBody(await apply(asha, today), "AppliedRoutines").added).toBe(0);
    await request(app).post(`${path}/resume`).set("Cookie", asha.cookie).expect(200);

    const edited = await request(app)
      .patch(path)
      .set("Cookie", asha.cookie)
      .send({ title: "Long run", categoryId: null })
      .expect(200);
    expect(readBody(edited, "Routine").title).toBe("Long run");
  });

  it("returns 400 for a past day, no days, a day out of range or a blank title", async () => {
    await apply(asha, addDays(today, -1)).expect(400);
    await postRoutine(asha, { weekdays: [] }).expect(400);
    await postRoutine(asha, { weekdays: [0] }).expect(400);
    await postRoutine(asha, { weekdays: [8] }).expect(400);
    await postRoutine(asha, { weekdays: [1, 1] }).expect(400);
    await postRoutine(asha, { title: "   " }).expect(400);
  });

  it("hides another user's routines and returns 404 for them, and 401 when logged out", async () => {
    const theirs = await createRoutine(bina);

    const list = await request(app).get(BASE).set("Cookie", asha.cookie).expect(200);
    expect(readBody(list, "RoutineList").items).toEqual([]);
    await request(app)
      .patch(`${BASE}/${theirs.id}`)
      .set("Cookie", asha.cookie)
      .send({ minutes: 1 })
      .expect(404);
    await request(app).delete(`${BASE}/${theirs.id}`).set("Cookie", asha.cookie).expect(404);
    await request(app).get(BASE).expect(401);
  });
});
