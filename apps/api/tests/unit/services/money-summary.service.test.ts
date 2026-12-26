import { beforeEach, describe, expect, it } from "vitest";
import { ValidationError } from "../../../src/errors/app-errors.js";
import { MoneySummaryService } from "../../../src/services/money-summary.service.js";
import { TransactionService } from "../../../src/services/transaction.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";
import { InMemoryTransactionRepository } from "../../support/fakes/in-memory-transaction.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

let categories: InMemoryCategoryRepository;
let transactions: TransactionService;
let summaries: MoneySummaryService;
let userId: string;

beforeEach(async () => {
  categories = new InMemoryCategoryRepository();
  const repository = new InMemoryTransactionRepository(categories);
  const users = new InMemoryUserRepository();
  transactions = new TransactionService({
    transactions: repository,
    categories,
    users,
    clock: new FakeClock(new Date("2026-11-28T00:00:00Z")),
  });
  summaries = new MoneySummaryService(repository, users);
  userId = (await users.create({ email: "a@b.test", displayName: "A", currency: "NPR" })).id;
});

function record(
  type: "EXPENSE" | "INCOME",
  amountMinor: number,
  extra: { date?: string; currency?: string; categoryId?: string } = {},
) {
  return transactions
    .create(userId, { type, amountMinor, date: "2026-11-15", ...extra })
    .then(({ record }) => record);
}

describe("getMonthlySummary", () => {
  it("totals income, expense and net per currency for the month only", async () => {
    await record("INCOME", 100_000);
    await record("EXPENSE", 30_000);
    await record("EXPENSE", 90_000, { date: "2026-11-30" });
    await record("EXPENSE", 999, { date: "2026-12-01" });
    await record("EXPENSE", 500, { currency: "USD" });
    const deleted = await record("INCOME", 1_000_000);
    await transactions.delete(userId, deleted.id);

    await expect(summaries.getMonthlySummary(userId, "2026-11")).resolves.toEqual({
      month: "2026-11",
      totals: [
        { currency: "NPR", incomeMinor: 100_000, expenseMinor: 120_000, netMinor: -20_000 },
        { currency: "USD", incomeMinor: 0, expenseMinor: 500, netMinor: -500 },
      ],
    });
  });

  it("returns no totals for an empty month", async () => {
    await expect(summaries.getMonthlySummary(userId, "2026-01")).resolves.toEqual({
      month: "2026-01",
      totals: [],
    });
  });
});

describe("getSpendByCategory", () => {
  it("groups the user's-currency expenses by category, largest first", async () => {
    const food = await categories.create(userId, {
      kind: "EXPENSE",
      name: "Food",
      color: "#111111",
    });
    const rent = await categories.create(userId, {
      kind: "EXPENSE",
      name: "Rent",
      color: "#222222",
    });
    await record("EXPENSE", 10_000, { categoryId: food.id });
    await record("EXPENSE", 15_000, { categoryId: food.id });
    await record("EXPENSE", 80_000, { categoryId: rent.id });
    await record("EXPENSE", 5_000);
    await record("EXPENSE", 99_999, { currency: "USD" });
    await record("INCOME", 500_000);

    await expect(summaries.getSpendByCategory(userId, "2026-11", undefined)).resolves.toEqual({
      month: "2026-11",
      currency: "NPR",
      items: [
        { categoryId: rent.id, categoryName: "Rent", amountMinor: 80_000 },
        { categoryId: food.id, categoryName: "Food", amountMinor: 25_000 },
        { categoryId: null, categoryName: null, amountMinor: 5_000 },
      ],
    });
  });

  it("uses a requested currency and rejects an unknown one", async () => {
    await record("EXPENSE", 99_999, { currency: "USD" });

    await expect(summaries.getSpendByCategory(userId, "2026-11", "USD")).resolves.toMatchObject({
      currency: "USD",
      items: [{ amountMinor: 99_999 }],
    });
    await expect(summaries.getSpendByCategory(userId, "2026-11", "ZZZ")).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe("getTrend", () => {
  it("totals each month of the period oldest first, with zeros for empty months", async () => {
    await record("INCOME", 100_000, { date: "2026-10-01" });
    await record("EXPENSE", 30_000, { date: "2026-10-31" });
    await record("EXPENSE", 50_000, { date: "2026-12-15" });
    await record("EXPENSE", 999, { date: "2026-09-30" });
    await record("EXPENSE", 999, { date: "2027-01-01" });
    await record("EXPENSE", 999, { date: "2026-12-15", currency: "USD" });

    const trend = await summaries.getTrend(userId, "2026-12", 3, undefined);

    expect(trend.currency).toBe("NPR");
    expect(trend.months).toEqual([
      { month: "2026-10", incomeMinor: 100_000, expenseMinor: 30_000, netMinor: 70_000 },
      { month: "2026-11", incomeMinor: 0, expenseMinor: 0, netMinor: 0 },
      { month: "2026-12", incomeMinor: 0, expenseMinor: 50_000, netMinor: -50_000 },
    ]);
    expect(trend.totals).toEqual({
      currency: "NPR",
      incomeMinor: 100_000,
      expenseMinor: 80_000,
      netMinor: 20_000,
    });
  });

  it("averages over every month of the period, rounding half up", async () => {
    await record("EXPENSE", 100, { date: "2026-12-01" });
    await record("EXPENSE", 1, { date: "2026-11-01" });

    const trend = await summaries.getTrend(userId, "2026-12", 6, undefined);

    expect(trend.months).toHaveLength(6);
    // 101 / 6 = 16.83 → 17
    expect(trend.averageExpenseMinor).toBe(17);
    expect(trend.averageIncomeMinor).toBe(0);
  });

  it("crosses a year end", async () => {
    await record("INCOME", 5_000, { date: "2026-02-10" });

    const trend = await summaries.getTrend(userId, "2027-01", 12, undefined);

    expect(trend.months[0]?.month).toBe("2026-02");
    expect(trend.months.at(-1)?.month).toBe("2027-01");
    expect(trend.totals.incomeMinor).toBe(5_000);
  });

  it("lists at most five of the period's largest spending categories", async () => {
    for (const [index, name] of ["A", "B", "C", "D", "E", "F"].entries()) {
      const category = await categories.create(userId, {
        kind: "EXPENSE",
        name,
        color: "#111111",
      });
      await record("EXPENSE", (index + 1) * 1_000, {
        categoryId: category.id,
        date: index % 2 === 0 ? "2026-11-03" : "2026-10-03",
      });
    }

    const trend = await summaries.getTrend(userId, "2026-11", 3, undefined);

    expect(trend.topCategories.map((item) => item.categoryName)).toEqual(["F", "E", "D", "C", "B"]);
  });

  it("uses a requested currency and refuses an unknown one", async () => {
    await record("EXPENSE", 700, { date: "2026-11-02", currency: "USD" });

    const trend = await summaries.getTrend(userId, "2026-11", 3, "USD");

    expect(trend.totals.expenseMinor).toBe(700);
    await expect(summaries.getTrend(userId, "2026-11", 3, "ZZZ")).rejects.toThrow(ValidationError);
  });
});
