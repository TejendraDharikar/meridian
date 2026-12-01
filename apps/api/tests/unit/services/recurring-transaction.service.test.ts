import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { RecurringTransactionService } from "../../../src/services/recurring-transaction.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";
import { InMemoryRecurringRepository } from "../../support/fakes/in-memory-recurring.repository.js";
import { InMemoryTransactionRepository } from "../../support/fakes/in-memory-transaction.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;

let clock: FakeClock;
let categories: InMemoryCategoryRepository;
let transactions: InMemoryTransactionRepository;
let service: RecurringTransactionService;
let userId: string;
let otherUserId: string;

beforeEach(async () => {
  // 06:00 UTC is 11:45 in Kathmandu: today is 29 November 2026.
  clock = new FakeClock(new Date("2026-11-29T06:00:00Z"));
  categories = new InMemoryCategoryRepository();
  transactions = new InMemoryTransactionRepository(categories);
  const users = new InMemoryUserRepository();
  service = new RecurringTransactionService({
    rules: new InMemoryRecurringRepository(transactions),
    categories,
    users,
    clock,
  });
  userId = (await users.create({ email: "a@b.test", displayName: "A", currency: "NPR" })).id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C", currency: "NPR" })).id;
});

function rent(overrides: Partial<Parameters<RecurringTransactionService["create"]>[1]> = {}) {
  return service.create(userId, {
    type: "EXPENSE",
    amountMinor: 2_500_000,
    frequency: "MONTHLY",
    startDate: "2026-09-01",
    note: " Flat rent ",
    ...overrides,
  });
}

async function recordedDates(): Promise<string[]> {
  const rows = await transactions.list(userId, { take: 1_000 });
  return rows.map((row) => row.date).sort();
}

describe("create", () => {
  it("adds a rule in the user's currency whose first repeat is its start date", async () => {
    const rule = await rent();

    expect(rule).toMatchObject({
      currency: "NPR",
      note: "Flat rent",
      nextDate: "2026-09-01",
      status: "ACTIVE",
    });
    expect(await recordedDates()).toEqual([]);
  });

  it("refuses an end before the start, a category of the wrong kind and an unknown currency", async () => {
    const salary = await categories.create(userId, {
      kind: "INCOME",
      name: "Salary",
      color: "#111111",
    });

    await expect(rent({ endDate: "2026-08-31" })).rejects.toThrow(ValidationError);
    await expect(rent({ categoryId: salary.id })).rejects.toThrow(ValidationError);
    await expect(rent({ currency: "ZZZ" })).rejects.toThrow(ValidationError);
    await expect(rent({ startDate: "2026-02-30" })).rejects.toThrow(ValidationError);
  });
});

describe("applyDue", () => {
  it("fills in every repeat from a past start up to today, once", async () => {
    const rule = await rent();

    await expect(service.applyDue(userId)).resolves.toBe(3);
    await expect(service.applyDue(userId)).resolves.toBe(0);

    expect(await recordedDates()).toEqual(["2026-09-01", "2026-10-01", "2026-11-01"]);
    const [first] = await transactions.list(userId, { take: 1 });
    expect(first).toMatchObject({
      amountMinor: 2_500_000,
      note: "Flat rent",
      recurringTransactionId: rule.id,
    });
    const [listed] = await service.list(userId);
    expect(listed?.nextDate).toBe("2026-12-01");
  });

  it("records a repeat due today in the user's time zone, not UTC", async () => {
    await rent({ frequency: "WEEKLY", startDate: "2026-11-30" });
    await expect(service.applyDue(userId)).resolves.toBe(0);

    // 20:00 UTC on the 29th is already the 30th in Kathmandu.
    clock.advanceMs(14 * MS_PER_HOUR);

    await expect(service.applyDue(userId)).resolves.toBe(1);
  });

  it("stops at the end date and then shows the rule as ended", async () => {
    await rent({ endDate: "2026-10-15" });

    await service.applyDue(userId);

    expect(await recordedDates()).toEqual(["2026-09-01", "2026-10-01"]);
    const [rule] = await service.list(userId);
    expect(rule?.status).toBe("ENDED");
  });

  it("leaves other users' rules alone", async () => {
    await service.create(otherUserId, {
      type: "EXPENSE",
      amountMinor: 1,
      frequency: "WEEKLY",
      startDate: "2026-11-01",
    });

    await expect(service.applyDue(userId)).resolves.toBe(0);
  });
});

describe("pause and resume", () => {
  it("records nothing while paused and skips the missed repeats on resume", async () => {
    const rule = await rent({ startDate: "2026-11-01" });
    await service.applyDue(userId);
    await service.pause(userId, rule.id);

    // Paused through December; today becomes 15 January.
    clock.advanceMs(47 * MS_PER_DAY);
    await expect(service.applyDue(userId)).resolves.toBe(0);
    const resumed = await service.resume(userId, rule.id);

    expect(resumed).toMatchObject({ status: "ACTIVE", nextDate: "2027-02-01" });
    expect(await recordedDates()).toEqual(["2026-11-01"]);
  });

  it("treats pausing a paused rule and resuming an active one as no change", async () => {
    const rule = await rent();

    await expect(service.resume(userId, rule.id)).resolves.toMatchObject({ status: "ACTIVE" });
    await service.pause(userId, rule.id);
    await expect(service.pause(userId, rule.id)).resolves.toMatchObject({ status: "PAUSED" });
  });
});

describe("update and delete", () => {
  it("changes future repeats only", async () => {
    const rule = await rent({ startDate: "2026-11-01" });
    await service.applyDue(userId);

    await service.update(userId, rule.id, { amountMinor: 2_700_000, note: null });
    clock.advanceMs(5 * MS_PER_DAY);
    await service.applyDue(userId);

    const rows = await transactions.list(userId, { take: 10 });
    expect(rows.map((row) => [row.date, row.amountMinor, row.note])).toEqual([
      ["2026-12-01", 2_700_000, null],
      ["2026-11-01", 2_500_000, "Flat rent"],
    ]);
  });

  it("refuses a type change that leaves a category of the old kind, and an end before the start", async () => {
    const food = await categories.create(userId, {
      kind: "EXPENSE",
      name: "Food",
      color: "#111111",
    });
    const rule = await rent({ categoryId: food.id });

    await expect(service.update(userId, rule.id, { type: "INCOME" })).rejects.toThrow(
      ValidationError,
    );
    await expect(service.update(userId, rule.id, { endDate: "2026-01-01" })).rejects.toThrow(
      ValidationError,
    );
    await expect(
      service.update(userId, rule.id, { type: "INCOME", categoryId: null }),
    ).resolves.toMatchObject({ type: "INCOME", categoryId: null });
  });

  it("returns not found for another user's rule", async () => {
    const theirs = await service.create(otherUserId, {
      type: "EXPENSE",
      amountMinor: 1,
      frequency: "WEEKLY",
      startDate: "2026-11-01",
    });

    await expect(service.update(userId, theirs.id, { amountMinor: 5 })).rejects.toThrow(
      NotFoundError,
    );
    await expect(service.pause(userId, theirs.id)).rejects.toThrow(NotFoundError);
    await expect(service.resume(userId, theirs.id)).rejects.toThrow(NotFoundError);
    await expect(service.delete(userId, theirs.id)).rejects.toThrow(NotFoundError);
  });
});

describe("list", () => {
  it("puts active and paused rules first by next date, ended rules last", async () => {
    await rent({ note: "ended", startDate: "2026-01-01", endDate: "2026-01-31" });
    await rent({ note: "later", startDate: "2026-12-20" });
    await rent({ note: "sooner", startDate: "2026-12-05" });
    await service.applyDue(userId);

    const notes = (await service.list(userId)).map((rule) => rule.note);

    expect(notes).toEqual(["sooner", "later", "ended"]);
  });
});
