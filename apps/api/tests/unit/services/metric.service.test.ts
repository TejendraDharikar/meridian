import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { encodeCursor } from "../../../src/lib/cursor.js";
import { MetricService } from "../../../src/services/metric.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryMetricRepository } from "../../support/fakes/in-memory-metric.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

// 20:00 UTC is already 29 November in Kathmandu (UTC+05:45).
const NOW = new Date("2026-11-28T20:00:00Z");

let repository: InMemoryMetricRepository;
let service: MetricService;
let userId: string;
let otherUserId: string;

beforeEach(async () => {
  const users = new InMemoryUserRepository();
  repository = new InMemoryMetricRepository();
  service = new MetricService({ metrics: repository, users, clock: new FakeClock(NOW) });
  userId = (await users.create({ email: "a@b.test", displayName: "A", timeZone: "Asia/Kathmandu" }))
    .id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C" })).id;
});

function createMetric(name = "Sleep", owner = userId) {
  return service.create(owner, { name, unit: "hours" });
}

describe("create", () => {
  it("trims the name and unit, and treats a blank unit as none", async () => {
    await expect(
      service.create(userId, { name: " Sleep ", unit: " hours " }),
    ).resolves.toMatchObject({ name: "Sleep", unit: "hours" });
    await expect(service.create(userId, { name: "Mood", unit: "  " })).resolves.toMatchObject({
      unit: null,
    });
    await expect(service.create(userId, { name: "Water" })).resolves.toMatchObject({ unit: null });
  });

  it("rejects a blank name and a duplicate name in any case", async () => {
    await createMetric("Sleep");

    await expect(createMetric("   ")).rejects.toMatchObject({
      fieldErrors: [{ path: "/body/name" }],
    });
    await expect(createMetric("sleep")).rejects.toBeInstanceOf(ConflictError);
  });

  it("lets two users use the same name", async () => {
    await createMetric("Sleep");
    await expect(createMetric("Sleep", otherUserId)).resolves.toMatchObject({ name: "Sleep" });
  });
});

describe("list", () => {
  it("pages through metrics by name", async () => {
    for (const name of ["Water", "Mood", "Sleep"]) await createMetric(name);

    const first = await service.list(userId, { limit: 2 });
    const second = await service.list(userId, { limit: 2, cursor: first.nextCursor ?? "" });

    expect(first.items.map((metric) => metric.name)).toEqual(["Mood", "Sleep"]);
    expect(second.items.map((metric) => metric.name)).toEqual(["Water"]);
    expect(second.nextCursor).toBeNull();
  });

  it("only returns the user's own metrics and rejects a foreign cursor", async () => {
    await createMetric("Sleep", otherUserId);

    await expect(service.list(userId, { limit: 10 })).resolves.toMatchObject({ items: [] });
    await expect(service.list(userId, { limit: 10, cursor: "nope" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe("update", () => {
  it("renames, and null or blank removes the unit", async () => {
    const metric = await createMetric();

    await expect(service.update(userId, metric.id, { name: "Rest" })).resolves.toMatchObject({
      name: "Rest",
      unit: "hours",
    });
    await expect(service.update(userId, metric.id, { unit: null })).resolves.toMatchObject({
      unit: null,
    });
  });

  it("rejects a duplicate name and another user's metric", async () => {
    const sleep = await createMetric("Sleep");
    await createMetric("Mood");

    await expect(service.update(userId, sleep.id, { name: "MOOD" })).rejects.toBeInstanceOf(
      ConflictError,
    );
    await expect(service.update(otherUserId, sleep.id, { name: "Mine" })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("goals", () => {
  it("starts with no goal and saves either side or both", async () => {
    await expect(createMetric()).resolves.toMatchObject({ goalMin: null, goalMax: null });
    await expect(
      service.create(userId, { name: "Water", unit: "L", goalMin: 4, goalMax: 5 }),
    ).resolves.toMatchObject({ goalMin: 4, goalMax: 5 });
    await expect(
      service.create(userId, { name: "Screen time", goalMax: 2 }),
    ).resolves.toMatchObject({ goalMin: null, goalMax: 2 });
  });

  it("rejects a lower goal above the upper goal when creating", async () => {
    await expect(
      service.create(userId, { name: "Water", goalMin: 5, goalMax: 4 }),
    ).rejects.toMatchObject({ fieldErrors: [{ path: "/body/goalMax" }] });
  });

  it("changes one side and keeps the other, and null removes a side", async () => {
    const metric = await service.create(userId, { name: "Water", goalMin: 4, goalMax: 5 });

    await expect(service.update(userId, metric.id, { goalMax: 6 })).resolves.toMatchObject({
      goalMin: 4,
      goalMax: 6,
    });
    await expect(service.update(userId, metric.id, { goalMin: null })).resolves.toMatchObject({
      goalMin: null,
      goalMax: 6,
    });
  });

  it("checks a one-sided change against the saved other side", async () => {
    const metric = await service.create(userId, { name: "Water", goalMin: 4, goalMax: 5 });

    await expect(service.update(userId, metric.id, { goalMin: 6 })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      service.update(userId, metric.id, { goalMin: 6, goalMax: 7 }),
    ).resolves.toMatchObject({ goalMin: 6, goalMax: 7 });
  });

  it("is 404 when changing the goal of another user's metric", async () => {
    const metric = await createMetric("Sleep", otherUserId);

    await expect(service.update(userId, metric.id, { goalMin: 7 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("delete", () => {
  it("removes the metric with its entries, and is 404 the second time", async () => {
    const metric = await createMetric();
    await service.upsertEntry(userId, metric.id, "2026-11-28", 7);

    await service.delete(userId, metric.id);

    expect(repository.entries.size).toBe(0);
    await expect(service.delete(userId, metric.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("upsertEntry", () => {
  it("creates the day's entry, then replaces its value", async () => {
    const metric = await createMetric();

    const created = await service.upsertEntry(userId, metric.id, "2026-11-28", 7.5);
    const replaced = await service.upsertEntry(userId, metric.id, "2026-11-28", 8);

    expect(replaced).toMatchObject({ id: created.id, date: "2026-11-28", value: 8 });
    expect(repository.entries.size).toBe(1);
  });

  it("accepts today in the user's time zone but rejects the day after", async () => {
    const metric = await createMetric();

    // Still 28 November in UTC, but 29 November in Kathmandu.
    await expect(service.upsertEntry(userId, metric.id, "2026-11-29", 7)).resolves.toMatchObject({
      date: "2026-11-29",
    });
    await expect(service.upsertEntry(userId, metric.id, "2026-11-30", 7)).rejects.toMatchObject({
      fieldErrors: [{ path: "/path/date" }],
    });
  });

  it("rejects an impossible day and another user's metric", async () => {
    const metric = await createMetric();

    await expect(service.upsertEntry(userId, metric.id, "2026-02-30", 7)).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      service.upsertEntry(otherUserId, metric.id, "2026-11-28", 7),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("listEntries", () => {
  async function metricWithEntries(days: string[]) {
    const metric = await createMetric();
    for (const [index, day] of days.entries()) {
      await service.upsertEntry(userId, metric.id, day, index);
    }
    return metric;
  }

  it("returns entries oldest first within the range, page by page", async () => {
    const metric = await metricWithEntries([
      "2026-11-27",
      "2026-11-20",
      "2026-11-25",
      "2026-11-22",
    ]);
    const range = { from: "2026-11-21", to: "2026-11-26" };

    const first = await service.listEntries(userId, metric.id, { ...range, limit: 1 });
    const second = await service.listEntries(userId, metric.id, {
      ...range,
      limit: 1,
      cursor: first.nextCursor ?? "",
    });

    expect(first.items.map((entry) => entry.date)).toEqual(["2026-11-22"]);
    expect(second.items.map((entry) => entry.date)).toEqual(["2026-11-25"]);
    expect(second.nextCursor).toBeNull();
  });

  it("rejects a range that starts after it ends, and a cursor with a bad day", async () => {
    const metric = await createMetric();

    await expect(
      service.listEntries(userId, metric.id, { from: "2026-11-20", to: "2026-11-10", limit: 5 }),
    ).rejects.toMatchObject({ fieldErrors: [{ path: "/query/to" }] });
    await expect(
      service.listEntries(userId, metric.id, { limit: 5, cursor: encodeCursor(["2026-02-30"]) }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("is 404 for another user's metric", async () => {
    const metric = await createMetric();
    await expect(service.listEntries(otherUserId, metric.id, { limit: 5 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});

describe("deleteEntry", () => {
  it("removes the day's entry, and is 404 when there is none", async () => {
    const metric = await createMetric();
    await service.upsertEntry(userId, metric.id, "2026-11-28", 7);

    await service.deleteEntry(userId, metric.id, "2026-11-28");

    await expect(service.deleteEntry(userId, metric.id, "2026-11-28")).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });

  it("is 404 for another user's metric", async () => {
    const metric = await createMetric();
    await service.upsertEntry(userId, metric.id, "2026-11-28", 7);

    await expect(service.deleteEntry(otherUserId, metric.id, "2026-11-28")).rejects.toBeInstanceOf(
      NotFoundError,
    );
    expect(repository.entries.size).toBe(1);
  });
});
