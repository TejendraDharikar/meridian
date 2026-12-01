import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import type { AppServices } from "../../src/app.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { startOfMonth, todayInTimeZone } from "../../src/lib/calendar-date.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

const BASE = "/v1/recurring-transactions";
const MISSING_ID = "01900000-0000-7000-8000-000000000000";
const PARALLEL_APPLIES = 6;

let prisma: PrismaClient;
let app: Express;
let services: AppServices;
let asha: SignedInUser;
let bina: SignedInUser;
/** The 1st of the month two months back, so a monthly rule has three repeats due. */
let twoMonthsAgo: string;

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
  twoMonthsAgo = startOfMonth(todayInTimeZone("Asia/Kathmandu"), 2);
});

function postRule(user: SignedInUser, body: object = {}) {
  return request(app)
    .post(BASE)
    .set("Cookie", user.cookie)
    .send({
      type: "EXPENSE",
      amountMinor: 2_500_000,
      frequency: "MONTHLY",
      startDate: twoMonthsAgo,
      ...body,
    });
}

async function createRule(user: SignedInUser, body: object = {}) {
  return readBody(await postRule(user, body).expect(201), "RecurringTransaction");
}

async function applyDue(user: SignedInUser) {
  const response = await request(app)
    .post(`${BASE}/apply-due`)
    .set("Cookie", user.cookie)
    .expect(200);
  return readBody(response, "AppliedRecurringTransactions").recorded;
}

async function listTransactions(user: SignedInUser) {
  const response = await request(app)
    .get("/v1/transactions")
    .set("Cookie", user.cookie)
    .expect(200);
  return readBody(response, "TransactionPage").items;
}

async function listRules(user: SignedInUser) {
  const response = await request(app).get(BASE).set("Cookie", user.cookie).expect(200);
  return readBody(response, "RecurringTransactionList").items;
}

describe("creating and applying", () => {
  it("fills in the repeats since a past start, once, linked to the rule", async () => {
    const rule = await createRule(asha, { note: "Rent" });
    expect(rule).toMatchObject({ currency: "NPR", status: "ACTIVE", nextDate: twoMonthsAgo });

    expect(await applyDue(asha)).toBe(3);
    expect(await applyDue(asha)).toBe(0);

    const transactions = await listTransactions(asha);
    expect(transactions).toHaveLength(3);
    expect(transactions.every((row) => row.recurringTransactionId === rule.id)).toBe(true);
    expect(transactions.every((row) => row.note === "Rent")).toBe(true);
  });

  it("never records a date twice when several applies run at once", async () => {
    await createRule(asha, { frequency: "WEEKLY" });

    const counts = await Promise.all(
      Array.from({ length: PARALLEL_APPLIES }, () => applyDue(asha)),
    );

    const transactions = await listTransactions(asha);
    expect(counts.reduce((sum, count) => sum + count, 0)).toBe(transactions.length);
    expect(new Set(transactions.map((row) => row.date)).size).toBe(transactions.length);
  });

  it("does not bring back a repeat the user deleted", async () => {
    await createRule(asha);
    await applyDue(asha);
    const [newest] = await listTransactions(asha);
    await request(app)
      .delete(`/v1/transactions/${newest?.id ?? ""}`)
      .set("Cookie", asha.cookie)
      .expect(204);

    // Force the rule back to its start to prove the database refuses the date a second time.
    await prisma.recurringTransaction.updateMany({
      where: { userId: asha.userId },
      data: { nextDate: new Date(`${twoMonthsAgo}T00:00:00Z`) },
    });

    expect(await applyDue(asha)).toBe(0);
    expect(await listTransactions(asha)).toHaveLength(2);
  });

  it("returns 400 for an end before the start, a wrong-kind category or a bad date", async () => {
    const salary = readBody(
      await request(app)
        .post("/v1/categories")
        .set("Cookie", asha.cookie)
        .send({ kind: "INCOME", name: "Pay" })
        .expect(201),
      "Category",
    );

    await postRule(asha, { endDate: "2000-01-01" }).expect(400);
    await postRule(asha, { categoryId: salary.id }).expect(400);
    await postRule(asha, { startDate: "2026-02-30" }).expect(400);
    await postRule(asha, { frequency: "DAILY" }).expect(400);
    await postRule(asha, { amountMinor: 0 }).expect(400);
  });

  it("returns 401 when logged out", async () => {
    await request(app).get(BASE).expect(401);
    await request(app).post(`${BASE}/apply-due`).expect(401);
  });
});

describe("managing a rule", () => {
  it("pauses, resumes, edits and ends a rule", async () => {
    const rule = await createRule(asha);
    const path = `${BASE}/${rule.id}`;

    const paused = await request(app).post(`${path}/pause`).set("Cookie", asha.cookie).expect(200);
    expect(readBody(paused, "RecurringTransaction").status).toBe("PAUSED");
    expect(await applyDue(asha)).toBe(0);

    const resumed = readBody(
      await request(app).post(`${path}/resume`).set("Cookie", asha.cookie).expect(200),
      "RecurringTransaction",
    );
    // Repeats missed while paused are skipped: the next one is today or later.
    expect(resumed.status).toBe("ACTIVE");
    expect((resumed.nextDate ?? "") >= todayInTimeZone("Asia/Kathmandu")).toBe(true);

    const ended = readBody(
      await request(app)
        .patch(path)
        .set("Cookie", asha.cookie)
        .send({ endDate: twoMonthsAgo })
        .expect(200),
      "RecurringTransaction",
    );
    expect(ended).toMatchObject({ status: "ENDED", nextDate: null });
  });

  it("keeps recorded transactions when the rule is deleted", async () => {
    const rule = await createRule(asha);
    await applyDue(asha);

    await request(app).delete(`${BASE}/${rule.id}`).set("Cookie", asha.cookie).expect(204);
    await request(app).delete(`${BASE}/${rule.id}`).set("Cookie", asha.cookie).expect(404);

    const transactions = await listTransactions(asha);
    expect(transactions).toHaveLength(3);
    expect(transactions.every((row) => row.recurringTransactionId === null)).toBe(true);
  });

  it("makes future repeats uncategorised when the category is deleted", async () => {
    const food = readBody(
      await request(app)
        .post("/v1/categories")
        .set("Cookie", asha.cookie)
        .send({ kind: "EXPENSE", name: "Groceries" })
        .expect(201),
      "Category",
    );
    await createRule(asha, { categoryId: food.id });

    await request(app).delete(`/v1/categories/${food.id}`).set("Cookie", asha.cookie).expect(204);

    expect((await listRules(asha))[0]?.categoryId).toBeNull();
  });

  it("hides another user's rules and returns 404 for them", async () => {
    const theirs = await createRule(bina);
    const path = `${BASE}/${theirs.id}`;

    expect(await listRules(asha)).toEqual([]);
    expect(await applyDue(asha)).toBe(0);
    await request(app).patch(path).set("Cookie", asha.cookie).send({ amountMinor: 1 }).expect(404);
    await request(app).post(`${path}/pause`).set("Cookie", asha.cookie).expect(404);
    await request(app).post(`${path}/resume`).set("Cookie", asha.cookie).expect(404);
    await request(app).delete(path).set("Cookie", asha.cookie).expect(404);
    await request(app).delete(`${BASE}/${MISSING_ID}`).set("Cookie", asha.cookie).expect(404);
  });
});
