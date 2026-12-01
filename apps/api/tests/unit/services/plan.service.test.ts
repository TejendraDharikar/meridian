import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { encodeCursor } from "../../../src/lib/cursor.js";
import { PlanService } from "../../../src/services/plan.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryPlanRepository } from "../../support/fakes/in-memory-plan.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

// 20:00 UTC is already 29 November in Kathmandu (UTC+05:45).
const NOW = new Date("2026-11-28T20:00:00Z");

let clock: FakeClock;
let users: InMemoryUserRepository;
let service: PlanService;
let userId: string;
let otherUserId: string;

beforeEach(async () => {
  clock = new FakeClock(NOW);
  users = new InMemoryUserRepository();
  service = new PlanService({ plans: new InMemoryPlanRepository(), users, clock });
  userId = (await users.create({ email: "a@b.test", displayName: "A", timeZone: "Asia/Kathmandu" }))
    .id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C" })).id;
});

function createPlan(startDate: string, endDate: string, title = "Plan", owner = userId) {
  return service.create(owner, { title, startDate, endDate });
}

describe("create", () => {
  it("trims the title, drops a blank description and computes the status", async () => {
    const plan = await service.create(userId, {
      title: "  Read 4 books ",
      description: "   ",
      startDate: "2026-11-01",
      endDate: "2026-12-31",
    });

    expect(plan).toMatchObject({
      title: "Read 4 books",
      description: null,
      completedAt: null,
      status: "IN_PROGRESS",
    });
  });

  it("uses today in the user's time zone, not UTC", async () => {
    // Still 28 November in UTC, but 29 November in Kathmandu.
    await expect(createPlan("2026-11-20", "2026-11-28")).resolves.toMatchObject({
      status: "OVERDUE",
    });
    await expect(createPlan("2026-11-29", "2026-11-30")).resolves.toMatchObject({
      status: "IN_PROGRESS",
    });
  });

  it("rejects an end before the start, an impossible day and a blank title", async () => {
    await expect(createPlan("2026-12-10", "2026-12-01")).rejects.toMatchObject({
      fieldErrors: [{ path: "/body/endDate" }],
    });
    await expect(createPlan("2026-02-30", "2026-03-01")).rejects.toBeInstanceOf(ValidationError);
    await expect(createPlan("2026-12-01", "2026-12-02", "   ")).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe("update", () => {
  it("marks done once, keeps the first completion time, and reopens", async () => {
    const plan = await createPlan("2026-11-01", "2026-11-10");

    const done = await service.update(userId, plan.id, { isCompleted: true });
    clock.advanceMs(60_000);
    const doneAgain = await service.update(userId, plan.id, { isCompleted: true });
    const reopened = await service.update(userId, plan.id, { isCompleted: false });

    expect(done).toMatchObject({ status: "DONE", completedAt: NOW });
    expect(doneAgain.completedAt).toEqual(NOW);
    expect(reopened).toMatchObject({ status: "OVERDUE", completedAt: null });
  });

  it("checks the end against the stored start when only one date changes", async () => {
    const plan = await createPlan("2026-12-01", "2026-12-31");

    await expect(service.update(userId, plan.id, { endDate: "2026-11-30" })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      service.update(userId, plan.id, { startDate: "2027-01-01" }),
    ).rejects.toBeInstanceOf(ValidationError);
    await expect(
      service.update(userId, plan.id, { startDate: "2026-11-01", description: " Notes " }),
    ).resolves.toMatchObject({ startDate: "2026-11-01", description: "Notes" });
  });

  it("clears the description with null", async () => {
    const plan = await service.create(userId, {
      title: "Trek",
      description: "Pack boots",
      startDate: "2026-12-01",
      endDate: "2026-12-10",
    });

    await expect(service.update(userId, plan.id, { description: null })).resolves.toMatchObject({
      description: null,
    });
  });

  it("treats another user's plan as not found", async () => {
    const others = await createPlan("2026-12-01", "2026-12-10", "Theirs", otherUserId);

    await expect(service.update(userId, others.id, { title: "Mine" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(service.delete(userId, others.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("list", () => {
  it("returns plans by start date, a page at a time", async () => {
    await createPlan("2026-12-01", "2026-12-02", "Second");
    await createPlan("2026-11-01", "2026-11-02", "First");
    await createPlan("2027-01-01", "2027-01-02", "Third");
    await createPlan("2026-10-01", "2026-10-02", "Not mine", otherUserId);

    const first = await service.list(userId, { limit: 2 });
    const second = await service.list(userId, { limit: 2, cursor: first.nextCursor ?? undefined });

    expect(first.items.map((plan) => plan.title)).toEqual(["First", "Second"]);
    expect(second.items.map((plan) => plan.title)).toEqual(["Third"]);
    expect(second.nextCursor).toBeNull();
  });

  it("filters by today's status", async () => {
    await createPlan("2026-12-01", "2026-12-02", "Upcoming");
    await createPlan("2026-11-20", "2026-12-02", "In progress");
    await createPlan("2026-11-01", "2026-11-02", "Overdue");
    const done = await createPlan("2026-11-01", "2026-11-02", "Done");
    await service.update(userId, done.id, { isCompleted: true });

    for (const [status, title] of [
      ["UPCOMING", "Upcoming"],
      ["IN_PROGRESS", "In progress"],
      ["OVERDUE", "Overdue"],
      ["DONE", "Done"],
    ] as const) {
      const page = await service.list(userId, { status, limit: 10 });
      expect(page.items.map((plan) => plan.title)).toEqual([title]);
    }
  });

  it("rejects a cursor with a bad date", async () => {
    await expect(
      service.list(userId, { cursor: encodeCursor(["2026-02-30", "id"]), limit: 2 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
