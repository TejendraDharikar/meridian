import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const MONTH = "2026-11";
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

async function createCategory(user: SignedInUser, name: string, kind = "EXPENSE") {
  const response = await request(app)
    .post("/v1/categories")
    .set("Cookie", user.cookie)
    .send({ kind, name })
    .expect(201);
  return readBody(response, "Category");
}

function postBudget(user: SignedInUser, body: object) {
  return request(app).post("/v1/budgets").set("Cookie", user.cookie).send(body);
}

async function createBudget(user: SignedInUser, categoryId: string, amountMinor = 10_000) {
  return readBody(await postBudget(user, { categoryId, amountMinor }).expect(201), "Budget");
}

async function spend(
  user: SignedInUser,
  categoryId: string,
  amountMinor: number,
  date = "2026-11-15",
) {
  await request(app)
    .post("/v1/transactions")
    .set("Cookie", user.cookie)
    .send({ type: "EXPENSE", amountMinor, date, categoryId })
    .expect(201);
}

async function listBudgets(user: SignedInUser, month = MONTH) {
  const response = await request(app)
    .get(`/v1/budgets?month=${month}`)
    .set("Cookie", user.cookie)
    .expect(200);
  return readBody(response, "BudgetMonth");
}

describe("POST /v1/budgets", () => {
  it("sets a limit on an expense category in the user's currency", async () => {
    const food = await createCategory(asha, "Food");

    const budget = await createBudget(asha, food.id, 50_000);

    expect(budget).toMatchObject({ categoryId: food.id, amountMinor: 50_000, currency: "NPR" });
  });

  it("returns 400 for an income category, another user's category or a missing one", async () => {
    const salary = await createCategory(asha, "Salary", "INCOME");
    const binasFood = await createCategory(bina, "Food");

    for (const categoryId of [salary.id, binasFood.id, MISSING_ID]) {
      const response = await postBudget(asha, { categoryId, amountMinor: 1 }).expect(400);
      expect(response.body).toMatchObject({ errors: [{ path: "/body/categoryId" }] });
    }
  });

  it("returns 400 for a zero, negative or fractional amount and an unknown currency", async () => {
    const food = await createCategory(asha, "Food");

    for (const amountMinor of [0, -1, 10.5]) {
      await postBudget(asha, { categoryId: food.id, amountMinor }).expect(400);
    }
    await postBudget(asha, { categoryId: food.id, amountMinor: 1, currency: "ZZZ" }).expect(400);
  });

  it("returns 409 for a second budget on the same category", async () => {
    const food = await createCategory(asha, "Food");
    await createBudget(asha, food.id);

    await postBudget(asha, { categoryId: food.id, amountMinor: 1 }).expect(409);
  });

  it("returns 401 when logged out", async () => {
    await request(app)
      .post("/v1/budgets")
      .send({ categoryId: MISSING_ID, amountMinor: 1 })
      .expect(401);
  });
});

describe("GET /v1/budgets", () => {
  it("shows each budget's spending for the month, sorted by category name", async () => {
    const rent = await createCategory(asha, "Rent");
    const food = await createCategory(asha, "Food");
    const fuel = await createCategory(asha, "Fuel");
    await createBudget(asha, rent.id, 50_000);
    await createBudget(asha, food.id, 10_000);
    await createBudget(asha, fuel.id, 10_000);
    await spend(asha, food.id, 8_000);
    await spend(asha, food.id, 9_999, "2026-10-31");
    await spend(asha, fuel.id, 12_000);

    const { items } = await listBudgets(asha);

    expect(items).toMatchObject([
      { categoryName: "Food", spentMinor: 8_000, remainingMinor: 2_000, status: "NEAR" },
      { categoryName: "Fuel", spentMinor: 12_000, remainingMinor: -2_000, status: "OVER" },
      { categoryName: "Rent", spentMinor: 0, remainingMinor: 50_000, status: "ON_TRACK" },
    ]);
  });

  it("does not show another user's budgets", async () => {
    const binasFood = await createCategory(bina, "Food");
    await createBudget(bina, binasFood.id);

    await expect(listBudgets(asha)).resolves.toEqual({ month: MONTH, items: [] });
  });

  it("returns 400 for a malformed month", async () => {
    await request(app).get("/v1/budgets?month=2026-13").set("Cookie", asha.cookie).expect(400);
  });

  it("drops the budget when its category is deleted", async () => {
    const food = await createCategory(asha, "Food");
    await createBudget(asha, food.id);

    await request(app).delete(`/v1/categories/${food.id}`).set("Cookie", asha.cookie).expect(204);

    await expect(listBudgets(asha)).resolves.toMatchObject({ items: [] });
  });
});

describe("PATCH /v1/budgets/{budgetId}", () => {
  it("changes the limit", async () => {
    const food = await createCategory(asha, "Food");
    const budget = await createBudget(asha, food.id);

    const response = await request(app)
      .patch(`/v1/budgets/${budget.id}`)
      .set("Cookie", asha.cookie)
      .send({ amountMinor: 75_000 })
      .expect(200);

    expect(readBody(response, "Budget").amountMinor).toBe(75_000);
  });

  it("returns 404 for another user's budget and 400 for a zero limit", async () => {
    const binasFood = await createCategory(bina, "Food");
    const budget = await createBudget(bina, binasFood.id);
    const path = `/v1/budgets/${budget.id}`;

    await request(app).patch(path).set("Cookie", asha.cookie).send({ amountMinor: 1 }).expect(404);
    await request(app).patch(path).set("Cookie", bina.cookie).send({ amountMinor: 0 }).expect(400);
  });
});

describe("DELETE /v1/budgets/{budgetId}", () => {
  it("deletes the budget, then returns 404", async () => {
    const food = await createCategory(asha, "Food");
    const budget = await createBudget(asha, food.id);
    const path = `/v1/budgets/${budget.id}`;

    await request(app).delete(path).set("Cookie", asha.cookie).expect(204);
    await request(app).delete(path).set("Cookie", asha.cookie).expect(404);
  });

  it("returns 404 for another user's budget", async () => {
    const binasFood = await createCategory(bina, "Food");
    const budget = await createBudget(bina, binasFood.id);

    await request(app).delete(`/v1/budgets/${budget.id}`).set("Cookie", asha.cookie).expect(404);
  });
});
