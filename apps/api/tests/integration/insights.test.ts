import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { addDays, toDateColumn, todayInTimeZone } from "../../src/lib/calendar-date.js";
import { createIntegrationApp } from "../support/create-integration-app.js";
import { readBody } from "../support/response-body.js";
import { createSignedInUser, type SignedInUser } from "../support/signed-in-user.js";

let prisma: PrismaClient;
let app: Express;
let asha: SignedInUser;
let bina: SignedInUser;
let today: string;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

beforeEach(async () => {
  await prisma.user.deleteMany();
  const fixture = createIntegrationApp(prisma);
  app = fixture.app;
  asha = await createSignedInUser(prisma, fixture.services, "asha@example.com");
  bina = await createSignedInUser(prisma, fixture.services, "bina@example.com");
  today = todayInTimeZone("Asia/Kathmandu");
});

function getInsights(user: SignedInUser, period: string, date = today) {
  return request(app).get(`/v1/insights?period=${period}&date=${date}`).set("Cookie", user.cookie);
}

async function addDay(user: SignedInUser) {
  const { userId } = user;
  const date = toDateColumn(today);
  await prisma.activity.createMany({
    data: [
      { userId, date, title: "Run", minutes: 30, isDone: true },
      { userId, date, title: "Not done", minutes: 99 },
    ],
  });
  await prisma.transaction.createMany({
    data: [
      { userId, date, type: "EXPENSE", amountMinor: 1_500n, currency: "NPR" },
      { userId, date, type: "INCOME", amountMinor: 9_000n, currency: "NPR" },
    ],
  });
  await prisma.metric.create({
    data: { userId, name: "Sleep", unit: "hours", entries: { create: { userId, date, value: 7 } } },
  });
  await prisma.metric.create({ data: { userId, name: "Never logged" } });
}

describe("GET /v1/insights", () => {
  it.each(["WEEK", "MONTH", "YEAR"])("adds up a %s of the caller's own data", async (period) => {
    await addDay(asha);
    await addDay(bina);

    const insights = readBody(await getInsights(asha, period).expect(200), "Insights");

    expect(insights.totals).toMatchObject({
      activitiesDone: 1,
      activityMinutes: 30,
      expenseMinor: 1_500,
      incomeMinor: 9_000,
    });
    const minutes = insights.buckets.map((bucket) => bucket.totals.activityMinutes);
    expect(minutes.reduce((total, value) => total + value, 0)).toBe(30);
    expect(insights.metrics).toMatchObject([{ name: "Sleep", average: 7, daysLogged: 1 }]);
    expect(insights.metrics[0]?.buckets).toHaveLength(insights.buckets.length);
  });

  it("answers with zeros for an account with no data", async () => {
    const insights = readBody(await getInsights(asha, "WEEK").expect(200), "Insights");
    expect(insights.totals.activitiesDone).toBe(0);
    expect(insights.buckets).toHaveLength(7);
    expect(insights.metrics).toEqual([]);
  });

  it("returns 400 for an unknown period or one not started, and 401 when logged out", async () => {
    await getInsights(asha, "DECADE").expect(400);
    await getInsights(asha, "WEEK", addDays(today, 8)).expect(400);
    await request(app).get(`/v1/insights?period=WEEK&date=${today}`).expect(401);
  });
});
