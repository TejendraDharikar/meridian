import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import type { FakeClock } from "../support/fakes/fake-clock.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

// 20:00 UTC on 28 November is already 29 November for the test users in Asia/Kathmandu.
const NOW = new Date("2026-11-28T20:00:00Z");
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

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

function post(user: SignedInUser, path: string, body: object) {
  return request(app).post(path).set("Cookie", user.cookie).send(body).expect(201);
}

/** Creates a resource and returns its id; the contract guarantees every created resource has one. */
async function createId(user: SignedInUser, path: string, body: object): Promise<string> {
  const created: unknown = (await post(user, path, body)).body;
  if (typeof created === "object" && created !== null && "id" in created) {
    if (typeof created.id === "string") return created.id;
  }
  throw new Error(`POST ${path} returned no id`);
}

function download(user: SignedInUser, dataset: string) {
  return request(app).get(`/v1/export/${dataset}`).set("Cookie", user.cookie);
}

/** The CSV's lines without the byte order mark and the final empty line. */
function linesOf(text: string): string[] {
  expect(text.startsWith(BYTE_ORDER_MARK)).toBe(true);
  return text.slice(BYTE_ORDER_MARK.length).split("\r\n").slice(0, -1);
}

describe("GET /v1/export/{dataset}", () => {
  it("sends a CSV attachment named for the dataset and the user's today, never cached", async () => {
    const response = await download(asha, "plans").expect(200);

    expect(response.headers["content-type"]).toBe("text/csv; charset=utf-8");
    expect(response.headers["content-disposition"]).toBe(
      "attachment; filename=meridian-plans-2026-11-29.csv",
    );
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(linesOf(response.text)).toEqual([
      "title,start_date,end_date,status,completed_at,description",
    ]);
  });

  it("exports only the caller's activities, with category names", async () => {
    const categoryId = await createId(asha, "/v1/categories", {
      kind: "ACTIVITY",
      name: "Exercise",
      color: "#0e7c86",
    });
    await post(asha, "/v1/activities", {
      date: "2026-11-28",
      title: "Run, then stretch",
      minutes: 30,
      categoryId,
    });
    await post(bina, "/v1/activities", { date: "2026-11-28", title: "Not Asha's" });

    const response = await download(asha, "activities").expect(200);

    expect(linesOf(response.text)).toEqual([
      "date,title,category,minutes,done,done_at",
      '2026-11-28,"Run, then stretch",Exercise,30,no,',
    ]);
  });

  it("exports transactions in normal units and leaves out deleted ones", async () => {
    await post(asha, "/v1/transactions", {
      type: "EXPENSE",
      amountMinor: 125_050,
      date: "2026-11-27",
      note: '=HYPERLINK("x")',
    });
    const deletedId = await createId(asha, "/v1/transactions", {
      type: "INCOME",
      amountMinor: 500,
      date: "2026-11-28",
    });
    await request(app)
      .delete(`/v1/transactions/${deletedId}`)
      .set("Cookie", asha.cookie)
      .expect(204);
    await post(bina, "/v1/transactions", { type: "INCOME", amountMinor: 9, date: "2026-11-28" });

    const response = await download(asha, "transactions").expect(200);

    expect(linesOf(response.text)).toEqual([
      "date,type,amount,currency,category,note",
      `2026-11-27,expense,1250.50,NPR,,"'=HYPERLINK(""x"")"`,
    ]);
  });

  it("exports plans with their status today, and projects in board order", async () => {
    await post(asha, "/v1/plans", {
      title: "Trek",
      startDate: "2026-11-01",
      endDate: "2026-11-28",
    });
    await post(asha, "/v1/projects", { title: "Second", status: "DONE" });
    await post(asha, "/v1/projects", { title: "First" });

    const plans = await download(asha, "plans").expect(200);
    const projects = await download(asha, "projects").expect(200);

    expect(linesOf(plans.text)[1]).toBe("Trek,2026-11-01,2026-11-28,overdue,,");
    expect(linesOf(projects.text)).toEqual([
      "status,position,title,description",
      "pending,0,First,",
      "done,0,Second,",
    ]);
  });

  it("exports metric entries by metric then day, keeping negative values", async () => {
    const waterId = await createId(asha, "/v1/metrics", { name: "Water", unit: "glasses" });
    const balanceId = await createId(asha, "/v1/metrics", { name: "Balance" });
    const put = (metricId: string, date: string, value: number) =>
      request(app)
        .put(`/v1/metrics/${metricId}/entries/${date}`)
        .set("Cookie", asha.cookie)
        .send({ value })
        .expect(200);
    await put(waterId, "2026-11-28", 8);
    await put(waterId, "2026-11-27", 6);
    await put(balanceId, "2026-11-28", -2.5);

    const response = await download(asha, "metric-entries").expect(200);

    expect(linesOf(response.text)).toEqual([
      "metric,unit,date,value",
      "Balance,,2026-11-28,-2.5",
      "Water,glasses,2026-11-27,6",
      "Water,glasses,2026-11-28,8",
    ]);
  });

  it("returns 400 for an unknown dataset and 401 when logged out", async () => {
    await download(asha, "passwords").expect(400);
    await request(app).get("/v1/export/plans").expect(401);
  });
});
