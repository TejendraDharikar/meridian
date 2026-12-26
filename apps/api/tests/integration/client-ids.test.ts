import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

// ADR 0025, step 3: a device-made ID makes a retried save safe.

const DAY = "2026-11-15";
const CLIENT_ID = "019ac9a0-1c00-7000-8000-000000000001";
const SIMULTANEOUS_RETRIES = 5;
const HTTP_OK = 200;
const HTTP_CREATED = 201;

let prisma: PrismaClient;
let app: Express;
let services: AppServices;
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
  ({ app, services } = createIntegrationApp(prisma));
  asha = await createSignedInUser(prisma, services, "asha@example.com");
  bina = await createSignedInUser(prisma, services, "bina@example.com");
});

function postActivity(user: SignedInUser, body: object = {}) {
  return request(app)
    .post("/v1/activities")
    .set("Cookie", user.cookie)
    .send({ id: CLIENT_ID, date: DAY, title: "Run", ...body });
}

function postTransaction(user: SignedInUser, body: object = {}) {
  return request(app)
    .post("/v1/transactions")
    .set("Cookie", user.cookie)
    .send({ id: CLIENT_ID, type: "EXPENSE", amountMinor: 45_000, date: DAY, ...body });
}

describe("POST /v1/activities with a device-made ID", () => {
  it("saves the activity under that ID", async () => {
    const response = await postActivity(asha).expect(201);

    expect(readBody(response, "Activity").id).toBe(CLIENT_ID);
  });

  it("answers a retry with 200 and the saved activity, without a duplicate", async () => {
    const first = await postActivity(asha).expect(201);

    const retry = await postActivity(asha, { title: "Different" }).expect(200);

    expect(retry.body).toEqual(first.body);
    expect(await prisma.activity.count()).toBe(1);
  });

  it("saves exactly once when retries arrive at the same moment", async () => {
    const responses = await Promise.all(
      Array.from({ length: SIMULTANEOUS_RETRIES }, () => postActivity(asha)),
    );

    const statuses = responses.map((response) => response.status);
    expect(statuses.filter((status) => status === HTTP_CREATED)).toHaveLength(1);
    expect(statuses.filter((status) => status === HTTP_OK)).toHaveLength(SIMULTANEOUS_RETRIES - 1);
    expect(await prisma.activity.count()).toBe(1);
  });

  it("answers 409 when another account already uses the ID, and reveals nothing", async () => {
    await postActivity(bina, { title: "Bina's run" }).expect(201);

    const response = await postActivity(asha).expect(409);

    expect(JSON.stringify(response.body)).not.toContain("Bina");
  });

  it("still makes its own ID when none is sent", async () => {
    const response = await request(app)
      .post("/v1/activities")
      .set("Cookie", asha.cookie)
      .send({ date: DAY, title: "Run" })
      .expect(201);

    expect(readBody(response, "Activity").id).not.toBe(CLIENT_ID);
  });
});

describe("POST /v1/transactions with a device-made ID", () => {
  it("saves the transaction under that ID", async () => {
    const response = await postTransaction(asha).expect(201);

    expect(readBody(response, "Transaction").id).toBe(CLIENT_ID);
  });

  it("answers a retry with 200 and the saved transaction, without a duplicate", async () => {
    const first = await postTransaction(asha).expect(201);

    const retry = await postTransaction(asha, { amountMinor: 1 }).expect(200);

    expect(retry.body).toEqual(first.body);
    expect(await prisma.transaction.count()).toBe(1);
  });

  it("saves exactly once when retries arrive at the same moment", async () => {
    const responses = await Promise.all(
      Array.from({ length: SIMULTANEOUS_RETRIES }, () => postTransaction(asha)),
    );

    expect(responses.filter((response) => response.status === HTTP_CREATED)).toHaveLength(1);
    expect(await prisma.transaction.count()).toBe(1);
  });

  it("answers 409 to a retry after the transaction was deleted, and keeps it deleted", async () => {
    await postTransaction(asha).expect(201);
    await request(app)
      .delete(`/v1/transactions/${CLIENT_ID}`)
      .set("Cookie", asha.cookie)
      .expect(204);

    await postTransaction(asha).expect(409);

    const stored = await prisma.transaction.findUniqueOrThrow({ where: { id: CLIENT_ID } });
    expect(stored.deletedAt).not.toBeNull();
  });

  it("answers 409 when another account already uses the ID", async () => {
    await postTransaction(bina).expect(201);

    await postTransaction(asha).expect(409);
  });
});

describe("IDs the contract refuses", () => {
  it.each([
    ["not a UUID", "not-a-uuid"],
    ["a UUID v4", "3b241101-e2bb-4255-8caf-4136c566a962"],
    ["upper case", CLIENT_ID.toUpperCase()],
  ])("rejects %s with 400", async (_label, id) => {
    await postActivity(asha, { id }).expect(400);
    await postTransaction(asha, { id }).expect(400);
  });
});
