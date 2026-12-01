// Demo data for local development and screenshots. Seeding is tooling, not request handling,
// so it uses Prisma directly instead of the API repositories. It only touches the demo user's rows.
import type { PrismaClient } from "../../src/db/prisma-client.js";
import type { CategoryKind, ProjectStatus } from "../../src/generated/prisma/enums.js";
import {
  addDays,
  startOfMonth,
  toDateColumn,
  type CalendarDate,
} from "../../src/lib/calendar-date.js";
import { Argon2PasswordHasher } from "../../src/lib/password-hasher.js";

export const DEMO_EMAIL = "demo@meridian.local";
const DEMO_TIME_ZONE = "Asia/Kathmandu";
const DEMO_CURRENCY = "NPR";
const PAISA_PER_RUPEE = 100;
const ACTIVITY_DAYS = 14;
const METRIC_DAYS = 30;
/** A year, so the Money trends chart has every range filled. */
const TRANSACTION_MONTHS = 12;

const CATEGORIES: { kind: CategoryKind; name: string; color: string }[] = [
  { kind: "ACTIVITY", name: "Exercise", color: "#0E7C86" },
  { kind: "ACTIVITY", name: "Study", color: "#3D5A80" },
  { kind: "ACTIVITY", name: "Work", color: "#FFB627" },
  { kind: "ACTIVITY", name: "Home", color: "#8D99AE" },
  { kind: "EXPENSE", name: "Food", color: "#E76F51" },
  { kind: "EXPENSE", name: "Transport", color: "#2A9D8F" },
  { kind: "EXPENSE", name: "Rent", color: "#264653" },
  { kind: "EXPENSE", name: "Utilities", color: "#F4A261" },
  { kind: "EXPENSE", name: "Fun", color: "#9B5DE5" },
  { kind: "INCOME", name: "Salary", color: "#0E7C86" },
  { kind: "INCOME", name: "Freelance", color: "#FFB627" },
];

/** Monthly limits in rupees, picked so the demo shows a budget on track, one near and one over. */
const BUDGETS: { category: string; amountInRupees: number }[] = [
  { category: "Food", amountInRupees: 15_000 },
  { category: "Transport", amountInRupees: 1_000 },
  { category: "Fun", amountInRupees: 1_500 },
];

const DAILY_ACTIVITIES = [
  { title: "Morning run", category: "Exercise", minutes: 30 },
  { title: "Read a chapter", category: "Study", minutes: 25 },
  { title: "Deep work block", category: "Work", minutes: 120 },
  { title: "Tidy the flat", category: "Home", minutes: 20 },
  { title: "Evening walk", category: "Exercise", minutes: 40 },
];

function rupees(amount: number): bigint {
  return BigInt(amount * PAISA_PER_RUPEE);
}

type CategoryIds = Map<string, string>;

function requireCategoryId(categoryIds: CategoryIds, name: string): string {
  const id = categoryIds.get(name);
  if (!id) throw new Error(`Seed category missing: ${name}`);
  return id;
}

function buildActivities(userId: string, today: CalendarDate, categoryIds: CategoryIds) {
  return Array.from({ length: ACTIVITY_DAYS }, (_, dayIndex) => dayIndex).flatMap((daysAgo) => {
    const date = addDays(today, -daysAgo);
    // Vary the day: 3 to 5 activities, more done on past days than today.
    const count = 3 + (daysAgo % 3);
    return DAILY_ACTIVITIES.slice(0, count).map((activity, index) => {
      const isDone = daysAgo === 0 ? index < 2 : (daysAgo + index) % 4 !== 0;
      return {
        userId,
        date: toDateColumn(date),
        title: activity.title,
        categoryId: requireCategoryId(categoryIds, activity.category),
        minutes: activity.minutes,
        isDone,
        doneAt: isDone ? new Date(`${date}T12:00:00.000Z`) : null,
      };
    });
  });
}

function buildTransactions(userId: string, today: CalendarDate, categoryIds: CategoryIds) {
  const transaction = (
    type: "EXPENSE" | "INCOME",
    category: string,
    amountInRupees: number,
    date: CalendarDate,
    note: string | null = null,
  ) => ({
    userId,
    type,
    amountMinor: rupees(amountInRupees),
    currency: DEMO_CURRENCY,
    date: toDateColumn(date),
    categoryId: requireCategoryId(categoryIds, category),
    note,
  });

  const rows = [];
  for (let monthsAgo = TRANSACTION_MONTHS - 1; monthsAgo >= 0; monthsAgo--) {
    const monthStart = startOfMonth(today, monthsAgo);
    rows.push(
      transaction("INCOME", "Salary", 150_000, monthStart, "Monthly salary"),
      transaction("EXPENSE", "Rent", 25_000, addDays(monthStart, 1), "Flat rent"),
      transaction(
        "EXPENSE",
        "Utilities",
        3_200,
        addDays(monthStart, 4),
        "Electricity and internet",
      ),
      transaction("INCOME", "Freelance", 20_000 + (monthsAgo % 4) * 5_000, addDays(monthStart, 14)),
      // Varies, so the months do not all look the same on the chart.
      transaction(
        "EXPENSE",
        "Fun",
        1_800 + (monthsAgo % 3) * 4_500,
        addDays(monthStart, 19),
        "Outings",
      ),
    );
    for (let day = 2; day < 28; day += 2) {
      rows.push(transaction("EXPENSE", "Food", 350 + ((day * 37) % 900), addDays(monthStart, day)));
      if (day % 6 === 0) {
        rows.push(transaction("EXPENSE", "Transport", 150 + day * 5, addDays(monthStart, day)));
      }
    }
  }
  // Keep the demo honest: nothing dated in the future.
  return rows.filter((row) => row.date <= toDateColumn(today));
}

function buildPlans(userId: string, today: CalendarDate) {
  const plan = (title: string, startOffset: number, endOffset: number, done = false) => ({
    userId,
    title,
    startDate: toDateColumn(addDays(today, startOffset)),
    endDate: toDateColumn(addDays(today, endOffset)),
    completedAt: done ? new Date() : null,
  });
  return [
    plan("Finish online course", -40, -10, true),
    plan("Read 4 books", -20, 40),
    plan("Annapurna base camp trek", 30, 42),
    plan("Renew passport", -30, -3),
  ];
}

const PROJECTS: { title: string; status: ProjectStatus; position: number }[] = [
  { title: "Meridian app", status: "ONGOING", position: 0 },
  { title: "Kitchen shelves", status: "ONGOING", position: 1 },
  { title: "Learn Nepali calligraphy", status: "PENDING", position: 0 },
  { title: "Photo album 2026", status: "PENDING", position: 1 },
  { title: "Garden herbs", status: "PENDING", position: 2 },
  { title: "Tax filing", status: "DONE", position: 0 },
];

const METRICS = [
  { name: "Sleep", unit: "hours", valueForDay: (i: number) => 6 + ((i * 7) % 5) * 0.5 },
  { name: "Weight", unit: "kg", valueForDay: (i: number) => 72 - i * 0.05 + ((i * 3) % 4) * 0.1 },
  { name: "Water", unit: "glasses", valueForDay: (i: number) => 5 + ((i * 5) % 5) },
  { name: "Mood", unit: "1-5", valueForDay: (i: number) => 2 + ((i * 11) % 4) },
];

/**
 * Replaces the demo user and all their data. Safe to run repeatedly.
 * Dates are relative to `today` so the demo always looks current.
 */
/**
 * Salary and rent as repeating rules. They start next month, so they never record a second copy of
 * a month the transaction history above already covers.
 */
function buildRecurringRules(userId: string, today: CalendarDate, categoryIds: CategoryIds) {
  const nextMonthStart = startOfMonth(today, -1);
  const rule = (
    type: "EXPENSE" | "INCOME",
    category: string,
    amountInRupees: number,
    startDate: CalendarDate,
    note: string,
  ) => ({
    userId,
    type,
    amountMinor: rupees(amountInRupees),
    currency: DEMO_CURRENCY,
    categoryId: requireCategoryId(categoryIds, category),
    note,
    frequency: "MONTHLY" as const,
    startDate: toDateColumn(startDate),
    nextDate: toDateColumn(startDate),
  });
  return [
    rule("INCOME", "Salary", 150_000, nextMonthStart, "Monthly salary"),
    rule("EXPENSE", "Rent", 25_000, addDays(nextMonthStart, 1), "Flat rent"),
  ];
}

export async function seedDemoData(
  prisma: PrismaClient,
  { password, today }: { password: string; today: CalendarDate },
): Promise<void> {
  // Deleting the user cascades to every row they own.
  await prisma.user.deleteMany({ where: { email: DEMO_EMAIL } });

  const user = await prisma.user.create({
    data: {
      email: DEMO_EMAIL,
      passwordHash: await new Argon2PasswordHasher().hash(password),
      displayName: "Demo User",
      timeZone: DEMO_TIME_ZONE,
      currency: DEMO_CURRENCY,
      emailVerifiedAt: new Date(),
    },
  });

  await prisma.category.createMany({
    data: CATEGORIES.map((category) => ({ userId: user.id, ...category })),
  });
  const categories = await prisma.category.findMany({ where: { userId: user.id } });
  const categoryIds: CategoryIds = new Map(
    categories.map((category) => [category.name, category.id]),
  );

  await prisma.activity.createMany({ data: buildActivities(user.id, today, categoryIds) });
  await prisma.transaction.createMany({ data: buildTransactions(user.id, today, categoryIds) });
  await prisma.budget.createMany({
    data: BUDGETS.map((budget) => ({
      userId: user.id,
      categoryId: requireCategoryId(categoryIds, budget.category),
      amountMinor: rupees(budget.amountInRupees),
      currency: DEMO_CURRENCY,
    })),
  });
  // Not one of the seeded daily activities, so applying it never adds a second copy of one.
  await prisma.routine.create({
    data: {
      userId: user.id,
      title: "Stretch",
      minutes: 10,
      weekdays: [1, 2, 3, 4, 5, 6, 7],
      categoryId: requireCategoryId(categoryIds, "Exercise"),
    },
  });
  await prisma.recurringTransaction.createMany({
    data: buildRecurringRules(user.id, today, categoryIds),
  });
  await prisma.plan.createMany({ data: buildPlans(user.id, today) });
  await prisma.project.createMany({
    data: PROJECTS.map((project) => ({ userId: user.id, ...project })),
  });

  for (const definition of METRICS) {
    const metric = await prisma.metric.create({
      data: { userId: user.id, name: definition.name, unit: definition.unit },
    });
    await prisma.metricEntry.createMany({
      data: Array.from({ length: METRIC_DAYS }, (_, daysAgo) => ({
        userId: user.id,
        metricId: metric.id,
        date: toDateColumn(addDays(today, -daysAgo)),
        value: Math.round(definition.valueForDay(daysAgo) * 10) / 10,
      })),
    });
  }
}
