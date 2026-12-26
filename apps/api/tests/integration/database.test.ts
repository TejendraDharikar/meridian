import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { PrismaHealthRepository } from "../../src/repositories/health.repository.js";

const EXPECTED_TABLES = [
  "Activity",
  "BodyProfile",
  "Budget",
  "Category",
  "Exercise",
  "Metric",
  "MetricEntry",
  "Plan",
  "Project",
  "RecurringTransaction",
  "RefreshToken",
  "Routine",
  "RoutineOccurrence",
  "Transaction",
  "User",
  "VerificationCode",
  "Workout",
  "WorkoutSet",
  "WorkoutTemplate",
  "WorkoutTemplateExercise",
];

let prisma: PrismaClient;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function createUser(email: string) {
  return prisma.user.create({
    data: { email, passwordHash: "not-a-real-hash", displayName: "Test User" },
  });
}

describe("migrations", () => {
  it("create every table in the schema", async () => {
    const rows = await prisma.$queryRaw<{ tableName: string }[]>`
      SELECT table_name AS "tableName" FROM information_schema.tables
      WHERE table_schema = current_schema() AND table_name <> '_prisma_migrations'
      ORDER BY table_name COLLATE "C"`;

    expect(rows.map((row) => row.tableName)).toEqual(EXPECTED_TABLES);
  });

  it("give new users the Nepal defaults and a UUID v7 id", async () => {
    const user = await createUser("defaults@meridian.test");

    expect(user.timeZone).toBe("Asia/Kathmandu");
    expect(user.currency).toBe("NPR");
    expect(user.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });
});

describe("database constraints", () => {
  it("reject a second user with the same email, ignoring case", async () => {
    await createUser("dup@meridian.test");

    await expect(createUser("DUP@meridian.test")).rejects.toMatchObject({ code: "P2002" });
  });

  it("treat category and metric names as equal regardless of case", async () => {
    const user = await createUser("names@meridian.test");
    const category = { userId: user.id, kind: "EXPENSE" as const, color: "#0e7c86" };
    await prisma.category.create({ data: { ...category, name: "Food" } });
    await prisma.metric.create({ data: { userId: user.id, name: "Sleep" } });

    await expect(
      prisma.category.create({ data: { ...category, name: "FOOD" } }),
    ).rejects.toMatchObject({ code: "P2002" });
    await expect(
      prisma.metric.create({ data: { userId: user.id, name: "sleep" } }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("reject negative amounts, minutes, positions and attempt counts", async () => {
    const user = await createUser("checks@meridian.test");
    const day = new Date("2026-11-28");

    await expect(
      prisma.transaction.create({
        data: { userId: user.id, type: "EXPENSE", amountMinor: -1n, currency: "NPR", date: day },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.activity.create({ data: { userId: user.id, date: day, title: "Run", minutes: -5 } }),
    ).rejects.toThrow();
    await expect(
      prisma.project.create({ data: { userId: user.id, title: "Site", position: -1 } }),
    ).rejects.toThrow();
    await expect(
      prisma.verificationCode.create({
        data: {
          userId: user.id,
          purpose: "EMAIL_VERIFICATION",
          codeHash: "x".repeat(64),
          expiresAt: day,
          failedAttempts: -1,
        },
      }),
    ).rejects.toThrow();
  });

  it("reject a budget limit of zero", async () => {
    const user = await createUser("budgets@meridian.test");
    const food = await prisma.category.create({
      data: { userId: user.id, kind: "EXPENSE", name: "Food", color: "#0e7c86" },
    });

    await expect(
      prisma.budget.create({
        data: { userId: user.id, categoryId: food.id, amountMinor: 0n, currency: "NPR" },
      }),
    ).rejects.toThrow();
  });

  it("reject names and emails longer than their limits", async () => {
    const user = await createUser("lengths@meridian.test");

    await expect(
      prisma.category.create({
        data: { userId: user.id, kind: "EXPENSE", color: "#0e7c86", name: "x".repeat(51) },
      }),
    ).rejects.toThrow();
    await expect(
      prisma.metric.create({ data: { userId: user.id, name: "x".repeat(61) } }),
    ).rejects.toThrow();
    await expect(createUser(`${"x".repeat(250)}@m.test`)).rejects.toThrow();
  });

  it("allow only one entry per metric per day", async () => {
    const user = await createUser("metrics@meridian.test");
    const metric = await prisma.metric.create({ data: { userId: user.id, name: "Sleep" } });
    const entry = { userId: user.id, metricId: metric.id, date: new Date("2026-11-28") };

    await prisma.metricEntry.create({ data: { ...entry, value: 7.5 } });

    await expect(prisma.metricEntry.create({ data: { ...entry, value: 8 } })).rejects.toMatchObject(
      {
        code: "P2002",
      },
    );
  });

  it("store money as exact integers beyond the 32-bit range", async () => {
    const user = await createUser("money@meridian.test");
    const largeAmountInPaisa = 5_000_000_000n;

    const transaction = await prisma.transaction.create({
      data: {
        userId: user.id,
        type: "INCOME",
        amountMinor: largeAmountInPaisa,
        currency: "NPR",
        date: new Date("2026-11-28"),
      },
    });

    expect(transaction.amountMinor).toBe(largeAmountInPaisa);
  });

  it("delete a user's rows when the user is deleted", async () => {
    const user = await createUser("cascade@meridian.test");
    await prisma.plan.create({
      data: {
        userId: user.id,
        title: "Trek",
        startDate: new Date("2026-12-01"),
        endDate: new Date("2026-12-10"),
      },
    });

    await prisma.user.delete({ where: { id: user.id } });

    expect(await prisma.plan.count({ where: { userId: user.id } })).toBe(0);
  });
});

describe("PrismaHealthRepository", () => {
  it("pings a reachable database", async () => {
    await expect(new PrismaHealthRepository(prisma).pingDatabase()).resolves.toBeUndefined();
  });

  it("fails to ping an unreachable database", async () => {
    const unreachable = createPrismaClient("postgresql://nobody:nothing@127.0.0.1:1/none");

    await expect(new PrismaHealthRepository(unreachable).pingDatabase()).rejects.toThrow();
    await unreachable.$disconnect();
  });
});
