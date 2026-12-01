import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import type { FakeClock } from "../support/fakes/fake-clock.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

// The test users are in Asia/Kathmandu, where this instant is 28 November.
const NOW = new Date("2026-11-28T06:00:00Z");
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
  clock.advanceMs(NOW.getTime() - clock.now().getTime());
  asha = await createSignedInUser(prisma, services, "asha@example.com");
  bina = await createSignedInUser(prisma, services, "bina@example.com");
});

function postPlan(user: SignedInUser, body: object) {
  return request(app)
    .post("/v1/plans")
    .set("Cookie", user.cookie)
    .send({ title: "Plan", startDate: "2026-12-01", endDate: "2026-12-10", ...body });
}

async function createPlan(user: SignedInUser, body: object = {}) {
  return readBody(await postPlan(user, body).expect(201), "Plan");
}

function patchPlan(user: SignedInUser, id: string, body: object) {
  return request(app).patch(`/v1/plans/${id}`).set("Cookie", user.cookie).send(body);
}

function listPlans(user: SignedInUser, query = "") {
  return request(app).get(`/v1/plans${query}`).set("Cookie", user.cookie);
}

describe("POST /v1/plans", () => {
  it("creates a plan and computes its status from the user's today", async () => {
    const plan = await createPlan(asha, {
      title: " Read 4 books ",
      description: "Two novels",
      startDate: "2026-11-01",
      endDate: "2026-12-31",
    });

    expect(plan).toMatchObject({
      title: "Read 4 books",
      description: "Two novels",
      startDate: "2026-11-01",
      endDate: "2026-12-31",
      completedAt: null,
      status: "IN_PROGRESS",
    });
  });

  it("returns 400 for an end before the start, an impossible day or a blank title", async () => {
    const response = await postPlan(asha, {
      startDate: "2026-12-10",
      endDate: "2026-12-01",
    }).expect(400);
    expect(response.body).toMatchObject({ errors: [{ path: "/body/endDate" }] });
    await postPlan(asha, { startDate: "2026-02-30" }).expect(400);
    await postPlan(asha, { title: "   " }).expect(400);
    await postPlan(asha, { description: "x".repeat(2001) }).expect(400);
  });

  it("returns 401 when logged out", async () => {
    await request(app)
      .post("/v1/plans")
      .send({ title: "Plan", startDate: "2026-12-01", endDate: "2026-12-10" })
      .expect(401);
  });
});

describe("GET /v1/plans", () => {
  it("lists only the caller's plans by start date, a page at a time", async () => {
    await createPlan(asha, { title: "Second", startDate: "2026-12-01" });
    await createPlan(asha, { title: "First", startDate: "2026-11-01" });
    await createPlan(asha, { title: "Third", startDate: "2026-12-05" });
    await createPlan(bina, { title: "Not mine", startDate: "2026-10-01" });

    const first = readBody(await listPlans(asha, "?limit=2").expect(200), "PlanPage");
    const second = await listPlans(asha, `?limit=2&cursor=${first.nextCursor ?? ""}`).expect(200);

    expect(first.items.map((plan) => plan.title)).toEqual(["First", "Second"]);
    expect(second.body).toMatchObject({ items: [{ title: "Third" }], nextCursor: null });
  });

  it("filters by status on the user's today, including plans that start or end today", async () => {
    await createPlan(asha, { title: "Upcoming", startDate: "2026-11-29", endDate: "2026-12-02" });
    await createPlan(asha, {
      title: "Starts today",
      startDate: "2026-11-28",
      endDate: "2026-12-02",
    });
    await createPlan(asha, { title: "Ends today", startDate: "2026-11-01", endDate: "2026-11-28" });
    await createPlan(asha, { title: "Overdue", startDate: "2026-11-01", endDate: "2026-11-27" });
    const done = await createPlan(asha, {
      title: "Done",
      startDate: "2026-11-01",
      endDate: "2026-11-02",
    });
    await patchPlan(asha, done.id, { isCompleted: true }).expect(200);

    const titlesFor = async (status: string) =>
      readBody(await listPlans(asha, `?status=${status}`).expect(200), "PlanPage").items.map(
        (plan) => plan.title,
      );

    expect(await titlesFor("UPCOMING")).toEqual(["Upcoming"]);
    expect(await titlesFor("IN_PROGRESS")).toEqual(["Ends today", "Starts today"]);
    expect(await titlesFor("OVERDUE")).toEqual(["Overdue"]);
    expect(await titlesFor("DONE")).toEqual(["Done"]);
  });

  it("pages through a status filter without losing rows", async () => {
    for (const day of ["01", "02", "03"]) {
      await createPlan(asha, {
        title: `Overdue ${day}`,
        startDate: `2026-11-${day}`,
        endDate: "2026-11-10",
      });
    }
    await createPlan(asha, { title: "Upcoming", startDate: "2026-11-02", endDate: "2026-12-30" });

    const first = readBody(
      await listPlans(asha, "?status=OVERDUE&limit=2").expect(200),
      "PlanPage",
    );
    const second = readBody(
      await listPlans(asha, `?status=OVERDUE&limit=2&cursor=${first.nextCursor ?? ""}`).expect(200),
      "PlanPage",
    );

    expect([...first.items, ...second.items].map((plan) => plan.title)).toEqual([
      "Overdue 01",
      "Overdue 02",
      "Overdue 03",
    ]);
  });

  it("returns 400 for an unknown status or a bad cursor", async () => {
    await listPlans(asha, "?status=LATE").expect(400);
    await listPlans(asha, "?cursor=bad").expect(400);
  });
});

describe("PATCH /v1/plans/{planId}", () => {
  it("marks a plan done and reopens it", async () => {
    const plan = await createPlan(asha, { startDate: "2026-11-01", endDate: "2026-11-10" });

    const done = await patchPlan(asha, plan.id, { isCompleted: true }).expect(200);
    expect(done.body).toMatchObject({ status: "DONE", completedAt: NOW.toISOString() });
    const reopened = await patchPlan(asha, plan.id, { isCompleted: false }).expect(200);
    expect(reopened.body).toMatchObject({ status: "OVERDUE", completedAt: null });
  });

  it("edits fields, clears the description and checks dates against stored values", async () => {
    const plan = await createPlan(asha, { description: "Notes" });

    await patchPlan(asha, plan.id, { endDate: "2026-11-30" }).expect(400);
    const response = await patchPlan(asha, plan.id, {
      title: "Trek",
      description: null,
      endDate: "2026-12-20",
    }).expect(200);

    expect(response.body).toMatchObject({
      title: "Trek",
      description: null,
      endDate: "2026-12-20",
    });
  });

  it("returns 400 for an empty body and 404 for another user's plan", async () => {
    const mine = await createPlan(asha);
    const binas = await createPlan(bina);

    await patchPlan(asha, mine.id, {}).expect(400);
    await patchPlan(asha, binas.id, { isCompleted: true }).expect(404);
    await patchPlan(asha, MISSING_ID, { isCompleted: true }).expect(404);
    const untouched = await prisma.plan.findUniqueOrThrow({ where: { id: binas.id } });
    expect(untouched.completedAt).toBeNull();
  });
});

describe("DELETE /v1/plans/{planId}", () => {
  it("deletes the caller's plan, and returns 404 for another user's", async () => {
    const mine = await createPlan(asha);
    const binas = await createPlan(bina);

    await request(app).delete(`/v1/plans/${mine.id}`).set("Cookie", asha.cookie).expect(204);
    await request(app).delete(`/v1/plans/${binas.id}`).set("Cookie", asha.cookie).expect(404);

    await expect(prisma.plan.findUnique({ where: { id: mine.id } })).resolves.toBeNull();
    await expect(prisma.plan.findUnique({ where: { id: binas.id } })).resolves.not.toBeNull();
  });
});
