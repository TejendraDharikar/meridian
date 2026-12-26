import { afterAll, beforeAll, describe, expect, inject, it } from "vitest";
import { DEMO_EMAIL, seedDemoData } from "../../prisma/seed/demo-seed.js";
import { createPrismaClient, type PrismaClient } from "../../src/db/prisma-client.js";
import { Argon2PasswordHasher } from "../../src/lib/password-hasher.js";

const PASSWORD = "demo-password-for-tests";
const TODAY = "2026-11-28";

let prisma: PrismaClient;

beforeAll(() => {
  prisma = createPrismaClient(inject("databaseUrl"));
});

afterAll(async () => {
  await prisma.$disconnect();
});

async function countDemoRows(userId: string) {
  const where = { userId };
  return {
    categories: await prisma.category.count({ where }),
    activities: await prisma.activity.count({ where }),
    transactions: await prisma.transaction.count({ where }),
    budgets: await prisma.budget.count({ where }),
    recurringTransactions: await prisma.recurringTransaction.count({ where }),
    routines: await prisma.routine.count({ where }),
    plans: await prisma.plan.count({ where }),
    projects: await prisma.project.count({ where }),
    exercises: await prisma.exercise.count({ where }),
    workouts: await prisma.workout.count({ where }),
    workoutSets: await prisma.workoutSet.count({ where }),
    workoutTemplates: await prisma.workoutTemplate.count({ where }),
    metrics: await prisma.metric.count({ where }),
    metricEntries: await prisma.metricEntry.count({ where }),
  };
}

describe("seedDemoData", () => {
  it("creates a demo user whose password works, with data in every table", async () => {
    await seedDemoData(prisma, { password: PASSWORD, today: TODAY });

    const user = await prisma.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
    expect(user.passwordHash).not.toBeNull();
    expect(await new Argon2PasswordHasher().verify(user.passwordHash ?? "", PASSWORD)).toBe(true);
    expect(user.emailVerifiedAt).not.toBeNull();
    expect(user.timeZone).toBe("Asia/Kathmandu");

    const counts = await countDemoRows(user.id);
    for (const count of Object.values(counts)) {
      expect(count).toBeGreaterThan(0);
    }
  });

  it("dates nothing after today", async () => {
    const user = await prisma.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
    const today = new Date(`${TODAY}T00:00:00.000Z`);

    const futureTransactions = await prisma.transaction.count({
      where: { userId: user.id, date: { gt: today } },
    });
    const futureActivities = await prisma.activity.count({
      where: { userId: user.id, date: { gt: today } },
    });

    const futureWorkouts = await prisma.workout.count({
      where: { userId: user.id, date: { gt: today } },
    });

    expect(futureWorkouts).toBe(0);
    expect(futureTransactions).toBe(0);
    expect(futureActivities).toBe(0);
  });

  it("replaces the demo data instead of duplicating it when run again", async () => {
    const first = await prisma.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
    const countsBefore = await countDemoRows(first.id);

    await seedDemoData(prisma, { password: PASSWORD, today: TODAY });

    const second = await prisma.user.findUniqueOrThrow({ where: { email: DEMO_EMAIL } });
    expect(await prisma.user.count({ where: { email: DEMO_EMAIL } })).toBe(1);
    expect(await countDemoRows(second.id)).toEqual(countsBefore);
    expect(await prisma.activity.count({ where: { userId: first.id } })).toBe(0);
  });
});
