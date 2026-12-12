import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { encodeCursor } from "../../../src/lib/cursor.js";
import type { CategoryKind } from "../../../src/repositories/category.repository.js";
import { TransactionService } from "../../../src/services/transaction.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";
import { InMemoryTransactionRepository } from "../../support/fakes/in-memory-transaction.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

const NOW = new Date("2026-11-28T09:00:00Z");
const DAY = "2026-11-28";
/** A device-made UUID v7, as the offline app sends. */
const CLIENT_ID = "019ac9a0-1c00-7000-8000-000000000001";

let clock: FakeClock;
let categories: InMemoryCategoryRepository;
let transactions: InMemoryTransactionRepository;
let service: TransactionService;
let userId: string;
let otherUserId: string;

beforeEach(async () => {
  clock = new FakeClock(NOW);
  categories = new InMemoryCategoryRepository();
  transactions = new InMemoryTransactionRepository(categories);
  const users = new InMemoryUserRepository();
  service = new TransactionService({ transactions, categories, users, clock });
  userId = (await users.create({ email: "a@b.test", displayName: "A", currency: "NPR" })).id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C" })).id;
});

function createCategory(owner: string, kind: CategoryKind, name = `${kind} cat`) {
  return categories.create(owner, { kind, name, color: "#000000" });
}

function expense(overrides: Partial<Parameters<TransactionService["create"]>[1]> = {}) {
  return service
    .create(userId, { type: "EXPENSE", amountMinor: 50_000, date: DAY, ...overrides })
    .then(({ record }) => record);
}

describe("create", () => {
  it("uses the user's currency, trims the note and stores a blank note as null", async () => {
    const withNote = await expense({ note: "  Lunch " });
    const blankNote = await expense({ note: "   " });

    expect(withNote).toMatchObject({ currency: "NPR", note: "Lunch", amountMinor: 50_000 });
    expect(blankNote.note).toBeNull();
  });

  it("accepts another known currency and rejects an unknown one", async () => {
    await expect(expense({ currency: "USD" })).resolves.toMatchObject({ currency: "USD" });
    await expect(expense({ currency: "ZZZ" })).rejects.toMatchObject({
      fieldErrors: [{ path: "/body/currency" }],
    });
  });

  it("requires a category of the same kind as the type, owned by the user", async () => {
    const food = await createCategory(userId, "EXPENSE");
    const salary = await createCategory(userId, "INCOME");
    const othersFood = await createCategory(otherUserId, "EXPENSE");

    await expect(expense({ categoryId: food.id })).resolves.toMatchObject({ categoryId: food.id });
    for (const categoryId of [salary.id, othersFood.id, "missing"]) {
      await expect(expense({ categoryId })).rejects.toMatchObject({
        fieldErrors: [{ path: "/body/categoryId" }],
      });
    }
  });

  it("rejects an impossible date", async () => {
    await expect(expense({ date: "2026-02-30" })).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("update", () => {
  it("edits fields, clears the category and note with null", async () => {
    const food = await createCategory(userId, "EXPENSE");
    const created = await expense({ categoryId: food.id, note: "Lunch" });

    const updated = await service.update(userId, created.id, {
      amountMinor: 75_000,
      date: "2026-11-27",
      categoryId: null,
      note: null,
    });

    expect(updated).toMatchObject({
      amountMinor: 75_000,
      date: "2026-11-27",
      categoryId: null,
      note: null,
    });
  });

  it("refuses a type change that leaves a category of the old kind", async () => {
    const food = await createCategory(userId, "EXPENSE");
    const salary = await createCategory(userId, "INCOME");
    const created = await expense({ categoryId: food.id });

    await expect(service.update(userId, created.id, { type: "INCOME" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      service.update(userId, created.id, { type: "INCOME", categoryId: salary.id }),
    ).resolves.toMatchObject({ type: "INCOME", categoryId: salary.id });
    await expect(
      service.update(userId, created.id, { type: "EXPENSE", categoryId: null }),
    ).resolves.toMatchObject({ type: "EXPENSE", categoryId: null });
  });

  it("treats another user's or a deleted transaction as not found", async () => {
    const { record: others } = await service.create(otherUserId, {
      type: "INCOME",
      amountMinor: 1,
      date: DAY,
    });
    const deleted = await expense();
    await service.delete(userId, deleted.id);

    await expect(service.update(userId, others.id, { amountMinor: 2 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(service.update(userId, deleted.id, { amountMinor: 2 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("delete", () => {
  it("soft-deletes once, then reports not found", async () => {
    const created = await expense();

    await service.delete(userId, created.id);

    expect(transactions.transactions.get(created.id)?.deletedAt).toEqual(NOW);
    await expect(service.delete(userId, created.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.list(userId, { limit: 10 })).resolves.toMatchObject({ items: [] });
  });
});

describe("list", () => {
  it("returns newest first by date, a page at a time", async () => {
    await expense({ note: "old", date: "2026-11-01" });
    await expense({ note: "new A", date: DAY });
    await expense({ note: "new B", date: DAY });
    await service.create(otherUserId, { type: "EXPENSE", amountMinor: 1, date: DAY });

    const first = await service.list(userId, { limit: 2 });
    const second = await service.list(userId, { limit: 2, cursor: first.nextCursor ?? undefined });

    expect(first.items.map((item) => item.note)).toEqual(["new B", "new A"]);
    expect(second.items.map((item) => item.note)).toEqual(["old"]);
    expect(second.nextCursor).toBeNull();
  });

  it("filters by date range, type and category", async () => {
    const food = await createCategory(userId, "EXPENSE");
    await expense({ note: "October", date: "2026-10-31" });
    await expense({ note: "Food", categoryId: food.id });
    await service.create(userId, { type: "INCOME", amountMinor: 1, date: DAY, note: "Pay" });

    const november = await service.list(userId, {
      from: "2026-11-01",
      to: "2026-11-30",
      limit: 10,
    });
    const incomes = await service.list(userId, { type: "INCOME", limit: 10 });
    const foodOnly = await service.list(userId, { categoryId: food.id, limit: 10 });

    expect(november.items.map((item) => item.note)).toEqual(["Pay", "Food"]);
    expect(incomes.items.map((item) => item.note)).toEqual(["Pay"]);
    expect(foodOnly.items.map((item) => item.note)).toEqual(["Food"]);
  });

  it("rejects a range that ends before it starts and a cursor with a bad date", async () => {
    await expect(
      service.list(userId, { from: "2026-11-30", to: "2026-11-01", limit: 10 }),
    ).rejects.toMatchObject({ fieldErrors: [{ path: "/query/from" }] });
    await expect(
      service.list(userId, { cursor: encodeCursor(["bad", NOW.toISOString(), "id"]), limit: 10 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("create with a device-made ID", () => {
  const withId = { id: CLIENT_ID, type: "EXPENSE", amountMinor: 45_000, date: DAY } as const;

  it("saves with that ID and reports it as new", async () => {
    const result = await service.create(userId, withId);

    expect(result).toMatchObject({ isNew: true, record: { id: CLIENT_ID, amountMinor: 45_000 } });
  });

  it("returns the saved transaction unchanged when the same save is retried", async () => {
    await service.create(userId, withId);

    const retry = await service.create(userId, { ...withId, amountMinor: 1 });

    expect(retry).toMatchObject({ isNew: false, record: { id: CLIENT_ID, amountMinor: 45_000 } });
    expect((await service.list(userId, { limit: 50 })).items).toHaveLength(1);
  });

  it("does not bring back a deleted transaction", async () => {
    await service.create(userId, withId);
    await service.delete(userId, CLIENT_ID);

    await expect(service.create(userId, withId)).rejects.toBeInstanceOf(ConflictError);
    expect((await service.list(userId, { limit: 50 })).items).toHaveLength(0);
  });

  it("refuses an ID another user already has", async () => {
    await service.create(otherUserId, withId);

    await expect(service.create(userId, withId)).rejects.toBeInstanceOf(ConflictError);
  });
});
