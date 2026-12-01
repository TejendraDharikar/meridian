import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const DAY = "2026-11-15";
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

function postTransaction(user: SignedInUser, body: object) {
  return request(app)
    .post("/v1/transactions")
    .set("Cookie", user.cookie)
    .send({ type: "EXPENSE", amountMinor: 50_000, date: DAY, ...body });
}

async function createTransaction(user: SignedInUser, body: object = {}) {
  return readBody(await postTransaction(user, body).expect(201), "Transaction");
}

async function createCategory(user: SignedInUser, kind: string, name = `${kind} category`) {
  const response = await request(app)
    .post("/v1/categories")
    .set("Cookie", user.cookie)
    .send({ kind, name })
    .expect(201);
  return readBody(response, "Category");
}

function get(user: SignedInUser, path: string) {
  return request(app).get(path).set("Cookie", user.cookie);
}

describe("POST /v1/transactions", () => {
  it("records an expense in the user's currency with an expense category", async () => {
    const food = await createCategory(asha, "EXPENSE");

    const transaction = await createTransaction(asha, { categoryId: food.id, note: " Lunch " });

    expect(transaction).toMatchObject({
      type: "EXPENSE",
      amountMinor: 50_000,
      currency: "NPR",
      date: DAY,
      categoryId: food.id,
      note: "Lunch",
    });
  });

  it("keeps amounts exact up to the largest safe integer", async () => {
    const transaction = await createTransaction(asha, { amountMinor: Number.MAX_SAFE_INTEGER });

    expect(transaction.amountMinor).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("returns 400 for a zero, fractional or negative amount, a bad date or currency", async () => {
    await postTransaction(asha, { amountMinor: 0 }).expect(400);
    await postTransaction(asha, { amountMinor: 10.5 }).expect(400);
    await postTransaction(asha, { amountMinor: -1 }).expect(400);
    await postTransaction(asha, { date: "2026-02-30" }).expect(400);
    await postTransaction(asha, { currency: "ZZZ" }).expect(400);
    await postTransaction(asha, { currency: "usd" }).expect(400);
  });

  it("returns 400 for an income category on an expense or another user's category", async () => {
    const salary = await createCategory(asha, "INCOME");
    const binasFood = await createCategory(bina, "EXPENSE");

    for (const categoryId of [salary.id, binasFood.id, MISSING_ID]) {
      const response = await postTransaction(asha, { categoryId }).expect(400);
      expect(response.body).toMatchObject({ errors: [{ path: "/body/categoryId" }] });
    }
  });

  it("returns 401 when logged out", async () => {
    await request(app)
      .post("/v1/transactions")
      .send({ type: "EXPENSE", amountMinor: 1, date: DAY })
      .expect(401);
  });
});

describe("GET /v1/transactions", () => {
  it("lists only the caller's live transactions, newest first, a page at a time", async () => {
    await createTransaction(asha, { note: "old", date: "2026-11-01" });
    await createTransaction(asha, { note: "new A" });
    await createTransaction(asha, { note: "new B" });
    const deleted = await createTransaction(asha, { note: "deleted" });
    await request(app).delete(`/v1/transactions/${deleted.id}`).set("Cookie", asha.cookie);
    await createTransaction(bina, { note: "not mine" });

    const first = readBody(
      await get(asha, "/v1/transactions?limit=2").expect(200),
      "TransactionPage",
    );
    const second = await get(
      asha,
      `/v1/transactions?limit=2&cursor=${first.nextCursor ?? ""}`,
    ).expect(200);

    expect(first.items.map((item) => item.note)).toEqual(["new B", "new A"]);
    expect(second.body).toMatchObject({ items: [{ note: "old" }], nextCursor: null });
  });

  it("filters by month range, type and category", async () => {
    const food = await createCategory(asha, "EXPENSE");
    await createTransaction(asha, { note: "October", date: "2026-10-31" });
    await createTransaction(asha, { note: "Food", categoryId: food.id });
    await createTransaction(asha, { note: "Pay", type: "INCOME" });

    const november = readBody(
      await get(asha, "/v1/transactions?from=2026-11-01&to=2026-11-30").expect(200),
      "TransactionPage",
    );
    const incomes = readBody(
      await get(asha, "/v1/transactions?type=INCOME").expect(200),
      "TransactionPage",
    );
    const foodOnly = readBody(
      await get(asha, `/v1/transactions?categoryId=${food.id}`).expect(200),
      "TransactionPage",
    );

    expect(november.items.map((item) => item.note)).toEqual(["Pay", "Food"]);
    expect(incomes.items.map((item) => item.note)).toEqual(["Pay"]);
    expect(foodOnly.items.map((item) => item.note)).toEqual(["Food"]);
  });

  it("returns 400 for a reversed range, a bad cursor or type", async () => {
    await get(asha, "/v1/transactions?from=2026-11-30&to=2026-11-01").expect(400);
    await get(asha, "/v1/transactions?cursor=nope").expect(400);
    await get(asha, "/v1/transactions?type=REFUND").expect(400);
  });
});

describe("PATCH /v1/transactions/{transactionId}", () => {
  it("edits a transaction and clears its category and note", async () => {
    const food = await createCategory(asha, "EXPENSE");
    const transaction = await createTransaction(asha, { categoryId: food.id, note: "Lunch" });

    const response = await request(app)
      .patch(`/v1/transactions/${transaction.id}`)
      .set("Cookie", asha.cookie)
      .send({ amountMinor: 70_000, categoryId: null, note: null })
      .expect(200);

    expect(response.body).toMatchObject({ amountMinor: 70_000, categoryId: null, note: null });
  });

  it("returns 400 when the type changes but the category stays of the old kind", async () => {
    const food = await createCategory(asha, "EXPENSE");
    const transaction = await createTransaction(asha, { categoryId: food.id });

    await request(app)
      .patch(`/v1/transactions/${transaction.id}`)
      .set("Cookie", asha.cookie)
      .send({ type: "INCOME" })
      .expect(400);
  });

  it("returns 404 for another user's or a deleted transaction", async () => {
    const binas = await createTransaction(bina);
    const deleted = await createTransaction(asha);
    await request(app)
      .delete(`/v1/transactions/${deleted.id}`)
      .set("Cookie", asha.cookie)
      .expect(204);

    for (const id of [binas.id, deleted.id, MISSING_ID]) {
      await request(app)
        .patch(`/v1/transactions/${id}`)
        .set("Cookie", asha.cookie)
        .send({ amountMinor: 1 })
        .expect(404);
    }
  });
});

describe("DELETE /v1/transactions/{transactionId}", () => {
  it("soft-deletes the row and then answers 404", async () => {
    const transaction = await createTransaction(asha);

    await request(app)
      .delete(`/v1/transactions/${transaction.id}`)
      .set("Cookie", asha.cookie)
      .expect(204);
    await request(app)
      .delete(`/v1/transactions/${transaction.id}`)
      .set("Cookie", asha.cookie)
      .expect(404);

    const row = await prisma.transaction.findUniqueOrThrow({ where: { id: transaction.id } });
    expect(row.deletedAt).not.toBeNull();
  });

  it("returns 404 for another user's transaction and leaves it alone", async () => {
    const binas = await createTransaction(bina);

    await request(app)
      .delete(`/v1/transactions/${binas.id}`)
      .set("Cookie", asha.cookie)
      .expect(404);

    const row = await prisma.transaction.findUniqueOrThrow({ where: { id: binas.id } });
    expect(row.deletedAt).toBeNull();
  });
});

describe("GET /v1/money/summary", () => {
  it("totals the month per currency, ignoring other months, users and deleted rows", async () => {
    await createTransaction(asha, { type: "INCOME", amountMinor: 100_000 });
    await createTransaction(asha, { amountMinor: 30_000, date: "2026-11-30" });
    await createTransaction(asha, { amountMinor: 999, date: "2026-12-01" });
    await createTransaction(asha, { amountMinor: 500, currency: "USD" });
    const deleted = await createTransaction(asha, { amountMinor: 77_777 });
    await request(app).delete(`/v1/transactions/${deleted.id}`).set("Cookie", asha.cookie);
    await createTransaction(bina, { amountMinor: 12_345 });

    const response = await get(asha, "/v1/money/summary?month=2026-11").expect(200);

    expect(response.body).toEqual({
      month: "2026-11",
      totals: [
        { currency: "NPR", incomeMinor: 100_000, expenseMinor: 30_000, netMinor: 70_000 },
        { currency: "USD", incomeMinor: 0, expenseMinor: 500, netMinor: -500 },
      ],
    });
  });

  it("returns 400 for a bad month and 401 when logged out", async () => {
    await get(asha, "/v1/money/summary?month=2026-13").expect(400);
    await get(asha, "/v1/money/summary").expect(400);
    await request(app).get("/v1/money/summary?month=2026-11").expect(401);
  });
});

describe("GET /v1/money/spend-by-category", () => {
  it("groups expenses in the user's currency by category, largest first", async () => {
    const food = await createCategory(asha, "EXPENSE", "Food");
    const rent = await createCategory(asha, "EXPENSE", "Rent");
    await createTransaction(asha, { amountMinor: 10_000, categoryId: food.id });
    await createTransaction(asha, { amountMinor: 15_000, categoryId: food.id });
    await createTransaction(asha, { amountMinor: 80_000, categoryId: rent.id });
    await createTransaction(asha, { amountMinor: 5_000 });
    await createTransaction(asha, { amountMinor: 1, currency: "USD" });
    await createTransaction(asha, { type: "INCOME", amountMinor: 500_000 });

    const response = await get(asha, "/v1/money/spend-by-category?month=2026-11").expect(200);

    expect(response.body).toEqual({
      month: "2026-11",
      currency: "NPR",
      items: [
        { categoryId: rent.id, categoryName: "Rent", amountMinor: 80_000 },
        { categoryId: food.id, categoryName: "Food", amountMinor: 25_000 },
        { categoryId: null, categoryName: null, amountMinor: 5_000 },
      ],
    });
  });

  it("uses a requested currency and returns 400 for an unknown one", async () => {
    await createTransaction(asha, { amountMinor: 1_234, currency: "USD" });

    await get(asha, "/v1/money/spend-by-category?month=2026-11&currency=USD")
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({ currency: "USD", items: [{ amountMinor: 1_234 }] });
      });
    await get(asha, "/v1/money/spend-by-category?month=2026-11&currency=ZZZ").expect(400);
  });
});

describe("GET /v1/money/trend", () => {
  it("returns six months by default, oldest first, ignoring deleted, other-currency and other users' rows", async () => {
    await createTransaction(asha, { type: "INCOME", amountMinor: 200_000, date: "2026-10-01" });
    await createTransaction(asha, { amountMinor: 50_000, date: "2026-11-30" });
    await createTransaction(asha, { amountMinor: 999, date: "2026-11-15", currency: "USD" });
    const deleted = await createTransaction(asha, { amountMinor: 999, date: "2026-11-15" });
    await request(app).delete(`/v1/transactions/${deleted.id}`).set("Cookie", asha.cookie);
    await createTransaction(bina, { amountMinor: 999, date: "2026-11-15" });

    const trend = readBody(
      await get(asha, "/v1/money/trend?month=2026-11").expect(200),
      "MoneyTrend",
    );

    expect(trend.months.map((month) => month.month)).toEqual([
      "2026-06",
      "2026-07",
      "2026-08",
      "2026-09",
      "2026-10",
      "2026-11",
    ]);
    expect(trend.months.at(-2)).toMatchObject({ incomeMinor: 200_000, expenseMinor: 0 });
    expect(trend.months.at(-1)).toMatchObject({ expenseMinor: 50_000, netMinor: -50_000 });
    expect(trend.totals).toMatchObject({ incomeMinor: 200_000, expenseMinor: 50_000 });
    expect(trend.averageExpenseMinor).toBe(8_333);
  });

  it("covers twelve months across a year end and names the top categories", async () => {
    const food = await createCategory(asha, "EXPENSE", "Food");
    await createTransaction(asha, { categoryId: food.id, amountMinor: 3_000, date: "2026-03-01" });
    await createTransaction(asha, { amountMinor: 1_000, date: "2027-02-28" });

    const trend = readBody(
      await get(asha, "/v1/money/trend?month=2027-02&months=12").expect(200),
      "MoneyTrend",
    );

    expect(trend.months).toHaveLength(12);
    expect(trend.months[0]?.month).toBe("2026-03");
    expect(trend.topCategories).toEqual([
      { categoryId: food.id, categoryName: "Food", amountMinor: 3_000 },
      { categoryId: null, categoryName: null, amountMinor: 1_000 },
    ]);
  });

  it("returns 400 for a missing or malformed month, an unsupported length or currency", async () => {
    await get(asha, "/v1/money/trend").expect(400);
    await get(asha, "/v1/money/trend?month=2026-13").expect(400);
    await get(asha, "/v1/money/trend?month=2026-11&months=5").expect(400);
    await get(asha, "/v1/money/trend?month=2026-11&currency=ZZZ").expect(400);
  });

  it("returns 401 when logged out", async () => {
    await request(app).get("/v1/money/trend?month=2026-11").expect(401);
  });
});
