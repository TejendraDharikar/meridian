import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import type { FakeClock } from "../support/fakes/fake-clock.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const DAY = "2026-11-28";
const MISSING_ID = "01900000-0000-7000-8000-000000000000";

let prisma: PrismaClient;
let app: Express;
let services: AppServices;
let clock: FakeClock;
let asha: SignedInUser;
let bina: SignedInUser;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  ({ app, services, clock } = createIntegrationApp(prisma));
  asha = await createSignedInUser(prisma, services, "asha@example.com");
  bina = await createSignedInUser(prisma, services, "bina@example.com");
});

async function createActivity(user: SignedInUser, body: object = {}) {
  const response = await request(app)
    .post("/v1/activities")
    .set("Cookie", user.cookie)
    .send({ date: DAY, title: "Run", ...body })
    .expect(201);
  return readBody(response, "Activity");
}

async function createCategory(user: SignedInUser, kind: string) {
  const response = await request(app)
    .post("/v1/categories")
    .set("Cookie", user.cookie)
    .send({ kind, name: `${kind} category` })
    .expect(201);
  return readBody(response, "Category");
}

function patchActivity(user: SignedInUser, id: string, body: object) {
  return request(app).patch(`/v1/activities/${id}`).set("Cookie", user.cookie).send(body);
}

describe("POST /v1/activities", () => {
  it("logs an activity with the caller's activity category", async () => {
    const category = await createCategory(asha, "ACTIVITY");

    const activity = await createActivity(asha, {
      title: " Morning run ",
      minutes: 30,
      categoryId: category.id,
    });

    expect(activity).toMatchObject({
      date: DAY,
      title: "Morning run",
      minutes: 30,
      categoryId: category.id,
      isDone: false,
      doneAt: null,
    });
  });

  it("returns 400 for another user's or an expense category", async () => {
    const binasCategory = await createCategory(bina, "ACTIVITY");
    const expenseCategory = await createCategory(asha, "EXPENSE");

    for (const categoryId of [binasCategory.id, expenseCategory.id, MISSING_ID]) {
      const response = await request(app)
        .post("/v1/activities")
        .set("Cookie", asha.cookie)
        .send({ date: DAY, title: "Run", categoryId })
        .expect(400);
      expect(response.body).toMatchObject({ errors: [{ path: "/body/categoryId" }] });
    }
  });

  it("returns 400 for a bad date, minutes over a day or a blank title", async () => {
    const send = (body: object) =>
      request(app)
        .post("/v1/activities")
        .set("Cookie", asha.cookie)
        .send({ date: DAY, title: "Run", ...body });

    await send({ date: "2026-02-30" })
      .expect(400)
      .expect((response) => {
        expect(response.body).toMatchObject({ errors: [{ path: "/body/date" }] });
      });
    await send({ minutes: 1441 }).expect(400);
    await send({ title: "   " }).expect(400);
  });

  it("returns 401 when logged out", async () => {
    await request(app).post("/v1/activities").send({ date: DAY, title: "Run" }).expect(401);
  });
});

describe("GET /v1/activities", () => {
  it("lists only the caller's activities for that day, oldest first, a page at a time", async () => {
    for (const title of ["First", "Second", "Third"]) await createActivity(asha, { title });
    await createActivity(asha, { title: "Yesterday", date: "2026-11-27" });
    await createActivity(bina, { title: "Not mine" });

    const first = await request(app)
      .get(`/v1/activities?date=${DAY}&limit=2`)
      .set("Cookie", asha.cookie)
      .expect(200);
    const firstPage = readBody(first, "ActivityPage");
    const second = await request(app)
      .get(`/v1/activities?date=${DAY}&limit=2&cursor=${firstPage.nextCursor ?? ""}`)
      .set("Cookie", asha.cookie)
      .expect(200);

    expect(firstPage.items.map((activity) => activity.title)).toEqual(["First", "Second"]);
    expect(second.body).toMatchObject({ items: [{ title: "Third" }], nextCursor: null });
  });

  it("returns 400 without a date or with a bad cursor, and 401 when logged out", async () => {
    await request(app).get("/v1/activities").set("Cookie", asha.cookie).expect(400);
    await request(app)
      .get(`/v1/activities?date=${DAY}&cursor=bad`)
      .set("Cookie", asha.cookie)
      .expect(400);
    await request(app).get(`/v1/activities?date=${DAY}`).expect(401);
  });
});

describe("GET /v1/activities/summary", () => {
  it("returns the day's progress", async () => {
    await createActivity(asha, { minutes: 30, isDone: true });
    await createActivity(asha, { minutes: 20 });
    await createActivity(bina, { minutes: 99, isDone: true });

    const response = await request(app)
      .get(`/v1/activities/summary?date=${DAY}`)
      .set("Cookie", asha.cookie)
      .expect(200);

    expect(response.body).toEqual({
      date: DAY,
      totalCount: 2,
      doneCount: 1,
      minutesLogged: 30,
      minutesPlanned: 50,
    });
  });

  it("returns zeros for an empty day and 400 for a bad date", async () => {
    await request(app)
      .get(`/v1/activities/summary?date=${DAY}`)
      .set("Cookie", asha.cookie)
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({ totalCount: 0, minutesPlanned: 0 });
      });
    await request(app)
      .get("/v1/activities/summary?date=tomorrow")
      .set("Cookie", asha.cookie)
      .expect(400);
  });
});

describe("PATCH /v1/activities/{activityId}", () => {
  it("ticks and unticks, keeping doneAt in step", async () => {
    const activity = await createActivity(asha);

    const ticked = await patchActivity(asha, activity.id, { isDone: true }).expect(200);
    expect(readBody(ticked, "Activity")).toMatchObject({
      isDone: true,
      doneAt: clock.now().toISOString(),
    });

    const unticked = await patchActivity(asha, activity.id, { isDone: false }).expect(200);
    expect(readBody(unticked, "Activity")).toMatchObject({ isDone: false, doneAt: null });
  });

  it("edits fields, moves the activity to another day and clears the category", async () => {
    const category = await createCategory(asha, "ACTIVITY");
    const activity = await createActivity(asha, { categoryId: category.id });

    const response = await patchActivity(asha, activity.id, {
      title: "Long run",
      minutes: 60,
      date: "2026-11-29",
      categoryId: null,
    }).expect(200);

    expect(response.body).toMatchObject({
      title: "Long run",
      minutes: 60,
      date: "2026-11-29",
      categoryId: null,
    });
  });

  it("returns 400 for an empty body or unknown field, and 404 for another user's activity", async () => {
    const mine = await createActivity(asha);
    const binas = await createActivity(bina);

    await patchActivity(asha, mine.id, {}).expect(400);
    await patchActivity(asha, mine.id, { userId: bina.userId }).expect(400);
    await patchActivity(asha, binas.id, { isDone: true }).expect(404);
    await patchActivity(asha, MISSING_ID, { isDone: true }).expect(404);

    const untouched = await prisma.activity.findUniqueOrThrow({ where: { id: binas.id } });
    expect(untouched.isDone).toBe(false);
  });
});

describe("DELETE /v1/activities/{activityId}", () => {
  it("deletes the caller's activity", async () => {
    const activity = await createActivity(asha);

    await request(app)
      .delete(`/v1/activities/${activity.id}`)
      .set("Cookie", asha.cookie)
      .expect(204);

    await expect(prisma.activity.findUnique({ where: { id: activity.id } })).resolves.toBeNull();
  });

  it("returns 404 for another user's activity and leaves it in place", async () => {
    const binas = await createActivity(bina);

    await request(app).delete(`/v1/activities/${binas.id}`).set("Cookie", asha.cookie).expect(404);

    await expect(prisma.activity.findUnique({ where: { id: binas.id } })).resolves.not.toBeNull();
  });
});

describe("POST /v1/activities/move-unfinished", () => {
  function move(user: SignedInUser, body: object) {
    return request(app)
      .post("/v1/activities/move-unfinished")
      .set("Cookie", user.cookie)
      .send(body);
  }

  async function titlesOn(user: SignedInUser, date: string) {
    const response = await request(app)
      .get(`/v1/activities?date=${date}`)
      .set("Cookie", user.cookie)
      .expect(200);
    return readBody(response, "ActivityPage").items.map((item) => item.title);
  }

  it("moves the caller's unfinished activities and leaves done ones and other users' alone", async () => {
    await createActivity(asha, { title: "Left over" });
    await createActivity(asha, { title: "Done", isDone: true });
    await createActivity(bina, { title: "Theirs" });

    const response = await move(asha, { fromDate: DAY, toDate: "2026-11-29" }).expect(200);

    expect(readBody(response, "MovedActivities").moved).toBe(1);
    expect(await titlesOn(asha, "2026-11-29")).toEqual(["Left over"]);
    expect(await titlesOn(asha, DAY)).toEqual(["Done"]);
    expect(await titlesOn(bina, DAY)).toEqual(["Theirs"]);
  });

  it("returns 400 for the same day, an impossible day or a missing field, and 401 when logged out", async () => {
    await move(asha, { fromDate: DAY, toDate: DAY }).expect(400);
    await move(asha, { fromDate: "2026-02-30", toDate: DAY }).expect(400);
    await move(asha, { fromDate: DAY }).expect(400);
    await request(app)
      .post("/v1/activities/move-unfinished")
      .send({ fromDate: DAY, toDate: "2026-11-29" })
      .expect(401);
  });
});
