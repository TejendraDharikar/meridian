import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import type { FakeClock } from "../support/fakes/fake-clock.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

// 20:00 UTC on 28 November is already 29 November for the test users in Asia/Kathmandu.
const NOW = new Date("2026-11-28T20:00:00Z");
const TODAY = "2026-11-29";
const TOMORROW = "2026-11-30";
const MISSING_ID = "01900000-0000-7000-8000-000000000000";
const CONCURRENT_SAVES = 8;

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

function postMetric(user: SignedInUser, body: object) {
  return request(app).post("/v1/metrics").set("Cookie", user.cookie).send(body);
}

async function createMetric(user: SignedInUser, name = "Sleep", unit = "hours") {
  return readBody(await postMetric(user, { name, unit }).expect(201), "Metric");
}

function putEntry(user: SignedInUser, metricId: string, date: string, body: object) {
  return request(app)
    .put(`/v1/metrics/${metricId}/entries/${date}`)
    .set("Cookie", user.cookie)
    .send(body);
}

function listEntries(user: SignedInUser, metricId: string, query = "") {
  return request(app).get(`/v1/metrics/${metricId}/entries${query}`).set("Cookie", user.cookie);
}

describe("POST /v1/metrics", () => {
  it("creates a metric with a trimmed name and unit", async () => {
    const response = await postMetric(asha, { name: " Sleep ", unit: " hours " }).expect(201);

    expect(response.body).toMatchObject({ name: "Sleep", unit: "hours" });
  });

  it("returns 409 for a duplicate name in any case, but not across users", async () => {
    await createMetric(asha, "Sleep");

    await postMetric(asha, { name: "SLEEP" }).expect(409);
    await postMetric(bina, { name: "Sleep" }).expect(201);
  });

  it("returns 400 for a blank or too-long name, or an unknown field, and 401 when logged out", async () => {
    await postMetric(asha, { name: "   " }).expect(400);
    await postMetric(asha, { name: "x".repeat(61) }).expect(400);
    await postMetric(asha, { name: "Sleep", colour: "red" }).expect(400);
    await request(app).post("/v1/metrics").send({ name: "Sleep" }).expect(401);
  });
});

describe("GET /v1/metrics", () => {
  it("lists only the caller's metrics by name, page by page", async () => {
    for (const name of ["Water", "Mood", "Sleep"]) await createMetric(asha, name);
    await createMetric(bina, "Steps");

    const first = readBody(
      await request(app).get("/v1/metrics?limit=2").set("Cookie", asha.cookie).expect(200),
      "MetricPage",
    );
    const second = await request(app)
      .get(`/v1/metrics?limit=2&cursor=${first.nextCursor ?? ""}`)
      .set("Cookie", asha.cookie)
      .expect(200);

    expect(first.items.map((metric) => metric.name)).toEqual(["Mood", "Sleep"]);
    expect(second.body).toMatchObject({ items: [{ name: "Water" }], nextCursor: null });
    await request(app).get("/v1/metrics?cursor=bad").set("Cookie", asha.cookie).expect(400);
  });
});

describe("PATCH and DELETE /v1/metrics/{metricId}", () => {
  it("renames and removes the unit", async () => {
    const metric = await createMetric(asha);

    const response = await request(app)
      .patch(`/v1/metrics/${metric.id}`)
      .set("Cookie", asha.cookie)
      .send({ name: "Rest", unit: null })
      .expect(200);

    expect(response.body).toMatchObject({ name: "Rest", unit: null });
  });

  it("returns 409 for a taken name, 400 for an empty body, and 404 for another user's metric", async () => {
    const sleep = await createMetric(asha, "Sleep");
    await createMetric(asha, "Mood");
    const binas = await createMetric(bina, "Steps");
    const patch = (id: string, body: object) =>
      request(app).patch(`/v1/metrics/${id}`).set("Cookie", asha.cookie).send(body);

    await patch(sleep.id, { name: "mood" }).expect(409);
    await patch(sleep.id, {}).expect(400);
    await patch(binas.id, { name: "Mine" }).expect(404);
    await patch(MISSING_ID, { name: "Mine" }).expect(404);
  });

  it("deletes a metric with its entries, and returns 404 for another user's", async () => {
    const metric = await createMetric(asha);
    const binas = await createMetric(bina, "Steps");
    await putEntry(asha, metric.id, TODAY, { value: 7 }).expect(200);

    await request(app).delete(`/v1/metrics/${metric.id}`).set("Cookie", asha.cookie).expect(204);
    await request(app).delete(`/v1/metrics/${binas.id}`).set("Cookie", asha.cookie).expect(404);

    expect(await prisma.metricEntry.count({ where: { userId: asha.userId } })).toBe(0);
    expect(await prisma.metric.count({ where: { userId: bina.userId } })).toBe(1);
  });
});

describe("metric goals", () => {
  const patch = (id: string, body: object) =>
    request(app).patch(`/v1/metrics/${id}`).set("Cookie", asha.cookie).send(body);

  it("saves a goal on create, changes one side on update, and null removes it", async () => {
    const created = readBody(
      await postMetric(asha, { name: "Water", unit: "L", goalMin: 4, goalMax: 5 }).expect(201),
      "Metric",
    );
    expect(created).toMatchObject({ goalMin: 4, goalMax: 5 });

    const raised = await patch(created.id, { goalMax: 6 }).expect(200);
    expect(raised.body).toMatchObject({ goalMin: 4, goalMax: 6 });

    const cleared = await patch(created.id, { goalMin: null, goalMax: null }).expect(200);
    expect(cleared.body).toMatchObject({ goalMin: null, goalMax: null });
  });

  it("returns a metric without a goal as nulls", async () => {
    expect(await createMetric(asha)).toMatchObject({ goalMin: null, goalMax: null });
  });

  it("returns 400 at goalMax when the lower goal is above the upper goal", async () => {
    const response = await postMetric(asha, { name: "Water", goalMin: 5, goalMax: 4 }).expect(400);
    expect(response.body).toMatchObject({ errors: [{ path: "/body/goalMax" }] });

    const metric = await createMetric(asha);
    await patch(metric.id, { goalMax: 8 }).expect(200);
    await patch(metric.id, { goalMin: 9 }).expect(400);
  });

  it("returns 400 for a goal that is not a number and 404 for another user's metric", async () => {
    const metric = await createMetric(asha);
    const binas = await createMetric(bina, "Steps");

    await patch(metric.id, { goalMin: "eight" }).expect(400);
    await patch(binas.id, { goalMin: 8 }).expect(404);
  });

  it("refuses an out-of-order goal in the database too", async () => {
    await expect(
      prisma.metric.create({
        data: { userId: asha.userId, name: "Water", goalMin: 5, goalMax: 4 },
      }),
    ).rejects.toThrow();
  });
});

describe("PUT /v1/metrics/{metricId}/entries/{date}", () => {
  it("creates the day's entry, then replaces its value", async () => {
    const metric = await createMetric(asha);

    const created = readBody(
      await putEntry(asha, metric.id, "2026-11-28", { value: 7.25 }).expect(200),
      "MetricEntry",
    );
    const replaced = await putEntry(asha, metric.id, "2026-11-28", { value: -3 }).expect(200);

    expect(created).toMatchObject({ metricId: metric.id, date: "2026-11-28", value: 7.25 });
    expect(replaced.body).toMatchObject({ id: created.id, value: -3 });
    expect(await prisma.metricEntry.count({ where: { metricId: metric.id } })).toBe(1);
  });

  it("accepts today in the user's time zone but rejects tomorrow", async () => {
    const metric = await createMetric(asha);

    await putEntry(asha, metric.id, TODAY, { value: 7 }).expect(200);
    const response = await putEntry(asha, metric.id, TOMORROW, { value: 7 }).expect(400);

    expect(response.body).toMatchObject({ errors: [{ path: "/path/date" }] });
  });

  it("returns 400 for a bad day or value, and 404 for another user's metric", async () => {
    const metric = await createMetric(asha);
    const binas = await createMetric(bina, "Steps");

    await putEntry(asha, metric.id, "2026-02-30", { value: 7 }).expect(400);
    await putEntry(asha, metric.id, "28-11-2026", { value: 7 }).expect(400);
    await putEntry(asha, metric.id, TODAY, { value: "seven" }).expect(400);
    await putEntry(asha, metric.id, TODAY, { value: 2e9 }).expect(400);
    await putEntry(asha, metric.id, TODAY, {}).expect(400);
    await putEntry(asha, binas.id, TODAY, { value: 7 }).expect(404);
    expect(await prisma.metricEntry.count()).toBe(0);
  });

  it("keeps one entry per day when the same new day is saved at once", async () => {
    const metric = await createMetric(asha);

    await Promise.all(
      Array.from({ length: CONCURRENT_SAVES }, (_, index) =>
        putEntry(asha, metric.id, TODAY, { value: index }).expect(200),
      ),
    );

    expect(await prisma.metricEntry.count({ where: { metricId: metric.id } })).toBe(1);
  });
});

describe("GET /v1/metrics/{metricId}/entries", () => {
  it("returns entries oldest first within the range, page by page", async () => {
    const metric = await createMetric(asha);
    for (const day of ["2026-11-27", "2026-11-20", "2026-11-25", "2026-11-22"]) {
      await putEntry(asha, metric.id, day, { value: 1 }).expect(200);
    }
    const range = "from=2026-11-21&to=2026-11-26&limit=1";

    const first = readBody(
      await listEntries(asha, metric.id, `?${range}`).expect(200),
      "MetricEntryPage",
    );
    const second = await listEntries(
      asha,
      metric.id,
      `?${range}&cursor=${first.nextCursor ?? ""}`,
    ).expect(200);

    expect(first.items.map((entry) => entry.date)).toEqual(["2026-11-22"]);
    expect(second.body).toMatchObject({ items: [{ date: "2026-11-25" }], nextCursor: null });
  });

  it("returns 400 for a reversed range or bad day, and 404 for another user's metric", async () => {
    const metric = await createMetric(asha);
    const binas = await createMetric(bina, "Steps");

    await listEntries(asha, metric.id, "?from=2026-11-20&to=2026-11-10").expect(400);
    await listEntries(asha, metric.id, "?from=2026-02-30").expect(400);
    await listEntries(asha, metric.id, "?cursor=bad").expect(400);
    await listEntries(asha, binas.id, "").expect(404);
  });
});

describe("DELETE /v1/metrics/{metricId}/entries/{date}", () => {
  it("removes the day's entry, and returns 404 when there is none or it is another user's", async () => {
    const metric = await createMetric(asha);
    const binas = await createMetric(bina, "Steps");
    await putEntry(asha, metric.id, TODAY, { value: 7 }).expect(200);
    await putEntry(bina, binas.id, TODAY, { value: 9 }).expect(200);
    const remove = (id: string) =>
      request(app).delete(`/v1/metrics/${id}/entries/${TODAY}`).set("Cookie", asha.cookie);

    await remove(metric.id).expect(204);
    await remove(metric.id).expect(404);
    await remove(binas.id).expect(404);
    expect(await prisma.metricEntry.count({ where: { userId: bina.userId } })).toBe(1);
  });
});
