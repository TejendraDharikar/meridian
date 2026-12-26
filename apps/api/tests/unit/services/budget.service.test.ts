import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { BudgetService } from "../../../src/services/budget.service.js";
import { TransactionService } from "../../../src/services/transaction.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryBudgetRepository } from "../../support/fakes/in-memory-budget.repository.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";
import { InMemoryTransactionRepository } from "../../support/fakes/in-memory-transaction.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

const MONTH = "2026-11";

let categories: InMemoryCategoryRepository;
let transactions: TransactionService;
let budgets: BudgetService;
let userId: string;
let otherUserId: string;

beforeEach(async () => {
  categories = new InMemoryCategoryRepository();
  const transactionRepository = new InMemoryTransactionRepository(categories);
  const users = new InMemoryUserRepository();
  transactions = new TransactionService({
    transactions: transactionRepository,
    categories,
    users,
    clock: new FakeClock(new Date("2026-11-28T00:00:00Z")),
  });
  budgets = new BudgetService({
    budgets: new InMemoryBudgetRepository(categories),
    categories,
    transactions: transactionRepository,
    users,
  });
  userId = (await users.create({ email: "a@b.test", displayName: "A", currency: "NPR" })).id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C", currency: "NPR" })).id;
});

function createCategory(name: string, kind: "EXPENSE" | "INCOME" = "EXPENSE", owner = userId) {
  return categories.create(owner, { kind, name, color: "#111111" });
}

function spend(
  amountMinor: number,
  extra: { categoryId?: string; date?: string; currency?: string },
) {
  return transactions
    .create(userId, {
      type: "EXPENSE",
      amountMinor,
      date: "2026-11-15",
      ...extra,
    })
    .then(({ record }) => record);
}

describe("create", () => {
  it("sets a limit on an expense category in the user's currency", async () => {
    const food = await createCategory("Food");

    const budget = await budgets.create(userId, { categoryId: food.id, amountMinor: 50_000 });

    expect(budget).toMatchObject({ categoryId: food.id, amountMinor: 50_000, currency: "NPR" });
  });

  it("refuses an income category, another user's category and a missing one", async () => {
    const salary = await createCategory("Salary", "INCOME");
    const theirs = await createCategory("Food", "EXPENSE", otherUserId);

    for (const categoryId of [salary.id, theirs.id, "missing"]) {
      await expect(budgets.create(userId, { categoryId, amountMinor: 1 })).rejects.toThrow(
        ValidationError,
      );
    }
  });

  it("refuses an unknown currency", async () => {
    const food = await createCategory("Food");

    await expect(
      budgets.create(userId, { categoryId: food.id, amountMinor: 1, currency: "ZZZ" }),
    ).rejects.toThrow(ValidationError);
  });

  it("refuses a second budget for the same category", async () => {
    const food = await createCategory("Food");
    await budgets.create(userId, { categoryId: food.id, amountMinor: 1 });

    await expect(budgets.create(userId, { categoryId: food.id, amountMinor: 2 })).rejects.toThrow(
      ConflictError,
    );
  });
});

describe("listForMonth", () => {
  it("counts only the month's expenses in the budget's category and currency", async () => {
    const food = await createCategory("Food");
    const rent = await createCategory("Rent");
    await budgets.create(userId, { categoryId: food.id, amountMinor: 10_000 });
    await budgets.create(userId, { categoryId: rent.id, amountMinor: 50_000 });
    await spend(3_000, { categoryId: food.id });
    await spend(6_000, { categoryId: food.id, date: "2026-11-30" });
    await spend(9_999, { categoryId: food.id, date: "2026-12-01" });
    await spend(9_999, { categoryId: food.id, currency: "USD" });
    await spend(9_999, {});
    const deleted = await spend(9_999, { categoryId: food.id });
    await transactions.delete(userId, deleted.id);

    const { month, items } = await budgets.listForMonth(userId, MONTH);

    expect(month).toBe(MONTH);
    expect(items).toMatchObject([
      { categoryName: "Food", spentMinor: 9_000, remainingMinor: 1_000, status: "NEAR" },
      { categoryName: "Rent", spentMinor: 0, remainingMinor: 50_000, status: "ON_TRACK" },
    ]);
  });

  it("shows a negative remainder once spending passes the limit", async () => {
    const food = await createCategory("Food");
    await budgets.create(userId, { categoryId: food.id, amountMinor: 10_000 });
    await spend(12_500, { categoryId: food.id });

    const { items } = await budgets.listForMonth(userId, MONTH);

    expect(items[0]).toMatchObject({ spentMinor: 12_500, remainingMinor: -2_500, status: "OVER" });
  });

  it("counts a budget in another currency against expenses in that currency", async () => {
    const travel = await createCategory("Travel");
    await budgets.create(userId, { categoryId: travel.id, amountMinor: 100, currency: "USD" });
    await spend(40, { categoryId: travel.id, currency: "USD" });
    await spend(99_999, { categoryId: travel.id });

    const { items } = await budgets.listForMonth(userId, MONTH);

    expect(items[0]).toMatchObject({ currency: "USD", spentMinor: 40, status: "ON_TRACK" });
  });

  it("does not show another user's budgets", async () => {
    const theirs = await createCategory("Food", "EXPENSE", otherUserId);
    await budgets.create(otherUserId, { categoryId: theirs.id, amountMinor: 1 });

    await expect(budgets.listForMonth(userId, MONTH)).resolves.toEqual({
      month: MONTH,
      items: [],
    });
  });
});

describe("updateAmount and delete", () => {
  it("changes the limit", async () => {
    const food = await createCategory("Food");
    const budget = await budgets.create(userId, { categoryId: food.id, amountMinor: 1 });

    const updated = await budgets.updateAmount(userId, budget.id, 70_000);

    expect(updated.amountMinor).toBe(70_000);
  });

  it("returns not found for another user's budget or a missing one", async () => {
    const theirs = await createCategory("Food", "EXPENSE", otherUserId);
    const budget = await budgets.create(otherUserId, { categoryId: theirs.id, amountMinor: 1 });

    for (const budgetId of [budget.id, "missing"]) {
      await expect(budgets.updateAmount(userId, budgetId, 5)).rejects.toThrow(NotFoundError);
      await expect(budgets.delete(userId, budgetId)).rejects.toThrow(NotFoundError);
    }
  });

  it("deletes a budget once", async () => {
    const food = await createCategory("Food");
    const budget = await budgets.create(userId, { categoryId: food.id, amountMinor: 1 });

    await budgets.delete(userId, budget.id);

    await expect(budgets.delete(userId, budget.id)).rejects.toThrow(NotFoundError);
    await expect(budgets.listForMonth(userId, MONTH)).resolves.toMatchObject({ items: [] });
  });
});
