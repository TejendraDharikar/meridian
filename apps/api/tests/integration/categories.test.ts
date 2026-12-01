import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const MISSING_ID = "01900000-0000-7000-8000-000000000000";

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

function createCategory(user: SignedInUser, body: object) {
  return request(app).post("/v1/categories").set("Cookie", user.cookie).send(body);
}

describe("POST /v1/categories", () => {
  it("creates a category with the default colour", async () => {
    const response = await createCategory(asha, { kind: "ACTIVITY", name: " Yoga " }).expect(201);

    expect(response.body).toMatchObject({ kind: "ACTIVITY", name: "Yoga", color: "#8D99AE" });
  });

  it("returns 409 for a duplicate name of the same kind", async () => {
    await createCategory(asha, { kind: "ACTIVITY", name: "Yoga" }).expect(201);

    await createCategory(asha, { kind: "ACTIVITY", name: "Yoga" }).expect(409);
  });

  it("returns 400 for a blank name or an unknown kind, and 401 when logged out", async () => {
    await createCategory(asha, { kind: "ACTIVITY", name: "  " }).expect(400);
    await createCategory(asha, { kind: "HOBBY", name: "Yoga" }).expect(400);
    await request(app).post("/v1/categories").send({ kind: "ACTIVITY", name: "Yoga" }).expect(401);
  });
});

describe("GET /v1/categories", () => {
  it("lists only the caller's categories, by name, one page at a time", async () => {
    for (const name of ["Charlie", "Alpha", "Bravo"]) {
      await createCategory(asha, { kind: "ACTIVITY", name }).expect(201);
    }
    await createCategory(asha, { kind: "EXPENSE", name: "Food" }).expect(201);
    await createCategory(bina, { kind: "ACTIVITY", name: "Aardvark" }).expect(201);

    const first = await request(app)
      .get("/v1/categories?kind=ACTIVITY&limit=2")
      .set("Cookie", asha.cookie)
      .expect(200);
    const second = await request(app)
      .get(
        `/v1/categories?kind=ACTIVITY&limit=2&cursor=${readBody(first, "CategoryPage").nextCursor ?? ""}`,
      )
      .set("Cookie", asha.cookie)
      .expect(200);

    expect(readBody(first, "CategoryPage").items.map((item) => item.name)).toEqual([
      "Alpha",
      "Bravo",
    ]);
    expect(second.body).toMatchObject({ items: [{ name: "Charlie" }], nextCursor: null });
  });

  it("returns 400 for an invalid cursor or limit", async () => {
    await request(app).get("/v1/categories?cursor=nope").set("Cookie", asha.cookie).expect(400);
    await request(app).get("/v1/categories?limit=0").set("Cookie", asha.cookie).expect(400);
  });
});

describe("PATCH and DELETE /v1/categories/{categoryId}", () => {
  it("updates and deletes the caller's category, leaving activities uncategorised", async () => {
    const created = await createCategory(asha, { kind: "ACTIVITY", name: "Yoga" }).expect(201);
    const { id } = readBody(created, "Category");
    const activity = await prisma.activity.create({
      data: { userId: asha.userId, date: new Date("2026-11-28"), title: "Stretch", categoryId: id },
    });

    await request(app)
      .patch(`/v1/categories/${id}`)
      .set("Cookie", asha.cookie)
      .send({ color: "#112233" })
      .expect(200)
      .expect((response) => {
        expect(readBody(response, "Category").color).toBe("#112233");
      });
    await request(app).delete(`/v1/categories/${id}`).set("Cookie", asha.cookie).expect(204);

    const after = await prisma.activity.findUniqueOrThrow({ where: { id: activity.id } });
    expect(after.categoryId).toBeNull();
  });

  it("returns 404 for another user's or a missing category", async () => {
    const created = await createCategory(bina, { kind: "ACTIVITY", name: "Yoga" }).expect(201);
    const { id } = readBody(created, "Category");

    await request(app)
      .patch(`/v1/categories/${id}`)
      .set("Cookie", asha.cookie)
      .send({ name: "Mine" })
      .expect(404);
    await request(app).delete(`/v1/categories/${id}`).set("Cookie", asha.cookie).expect(404);
    await request(app)
      .delete(`/v1/categories/${MISSING_ID}`)
      .set("Cookie", asha.cookie)
      .expect(404);
    await expect(prisma.category.findUnique({ where: { id } })).resolves.not.toBeNull();
  });
});
