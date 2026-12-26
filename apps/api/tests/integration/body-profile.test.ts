import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

// 20:00 UTC on 28 November is already 29 November for the test users in Asia/Kathmandu.
const NOW = new Date("2026-11-28T20:00:00Z");
const TODAY = "2026-11-29";
const TOMORROW = "2026-11-30";
const EMPTY = {
  heightMillimeters: null,
  birthDate: null,
  sex: null,
  activityLevel: null,
  goalWeightGrams: null,
};
const FILLED = {
  heightMillimeters: 1755,
  birthDate: "1996-02-29",
  sex: "FEMALE",
  activityLevel: "MODERATE",
  goalWeightGrams: 65_500,
};

let prisma: PrismaClient;
let app: Express;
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
  const integration = createIntegrationApp(prisma);
  app = integration.app;
  integration.clock.advanceMs(NOW.getTime() - integration.clock.now().getTime());
  asha = await createSignedInUser(prisma, integration.services, "asha@example.com");
  bina = await createSignedInUser(prisma, integration.services, "bina@example.com");
});

function getProfile(user: SignedInUser) {
  return request(app).get("/v1/body-profile").set("Cookie", user.cookie);
}

function saveProfile(user: SignedInUser, body: object) {
  return request(app).put("/v1/body-profile").set("Cookie", user.cookie).send(body);
}

describe("GET /v1/body-profile", () => {
  it("is all nulls until it is filled in", async () => {
    expect((await getProfile(asha).expect(200)).body).toEqual(EMPTY);
  });

  it("needs a session", async () => {
    await request(app).get("/v1/body-profile").expect(401);
    await request(app).put("/v1/body-profile").send(EMPTY).expect(401);
  });
});

describe("PUT /v1/body-profile", () => {
  it("saves the profile for the caller only", async () => {
    expect((await saveProfile(asha, FILLED).expect(200)).body).toEqual(FILLED);

    expect((await getProfile(asha).expect(200)).body).toEqual(FILLED);
    expect((await getProfile(bina).expect(200)).body).toEqual(EMPTY);
  });

  it("replaces every field, so one can be cleared again", async () => {
    await saveProfile(asha, FILLED).expect(200);
    await saveProfile(asha, { ...EMPTY, heightMillimeters: 1700 }).expect(200);

    expect((await getProfile(asha)).body).toEqual({ ...EMPTY, heightMillimeters: 1700 });
  });

  it("accepts a birth date of today and refuses one that is still to come", async () => {
    await saveProfile(asha, { ...EMPTY, birthDate: TODAY }).expect(200);

    await saveProfile(asha, { ...EMPTY, birthDate: TOMORROW }).expect(400);
    await saveProfile(asha, { ...EMPTY, birthDate: "1899-12-31" }).expect(400);
    await saveProfile(asha, { ...EMPTY, birthDate: "1997-02-29" }).expect(400);
  });

  it.each([
    ["a height in centimetres", { heightMillimeters: 175 }],
    ["an impossible goal", { goalWeightGrams: 1_000 }],
    ["an unknown activity level", { activityLevel: "HEROIC" }],
    ["an unknown field", { weightGrams: 70_000 }],
  ])("refuses %s", async (_what, change) => {
    await saveProfile(asha, { ...EMPTY, ...change }).expect(400);
  });

  it("refuses a missing field instead of clearing it", async () => {
    await saveProfile(asha, { heightMillimeters: 1700 }).expect(400);
  });

  it("is deleted with the account", async () => {
    await saveProfile(asha, FILLED).expect(200);
    await prisma.user.delete({ where: { email: "asha@example.com" } });

    expect(await prisma.bodyProfile.count()).toBe(0);
  });
});

describe("GET /v1/export/body-profile", () => {
  it("has one row in everyday units, and none before it is filled in", async () => {
    await saveProfile(asha, FILLED).expect(200);
    const download = (user: SignedInUser) =>
      request(app).get("/v1/export/body-profile").set("Cookie", user.cookie).expect(200);

    const header = "height_cm,birth_date,sex,activity_level,goal_weight_kg";
    expect((await download(asha)).text).toContain(
      `${header}\r\n175.5,1996-02-29,female,moderate,65.5\r\n`,
    );
    expect((await download(bina)).text.trimEnd().endsWith(header)).toBe(true);
  });
});
