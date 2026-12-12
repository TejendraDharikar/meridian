import { beforeEach, describe, expect, it } from "vitest";
import { ConflictError, NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { encodeCursor } from "../../../src/lib/cursor.js";
import { ActivityService } from "../../../src/services/activity.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryActivityRepository } from "../../support/fakes/in-memory-activity.repository.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";

const USER = "user-1";
const OTHER_USER = "user-2";
const DAY = "2026-11-28";
const NOW = new Date("2026-11-28T09:00:00Z");
/** A device-made UUID v7, as the offline app sends. */
const CLIENT_ID = "019ac9a0-1c00-7000-8000-000000000001";

let clock: FakeClock;
let activities: InMemoryActivityRepository;
let categories: InMemoryCategoryRepository;
let service: ActivityService;

beforeEach(() => {
  clock = new FakeClock(NOW);
  activities = new InMemoryActivityRepository();
  categories = new InMemoryCategoryRepository();
  service = new ActivityService({ activities, categories, clock });
});

function createCategory(userId: string, kind: "ACTIVITY" | "EXPENSE" = "ACTIVITY") {
  return categories.create(userId, { kind, name: `${kind} cat`, color: "#000000" });
}

describe("create", () => {
  it("trims the title and defaults to 0 minutes, not done", async () => {
    const { record: activity } = await service.create(USER, { date: DAY, title: "  Run " });

    expect(activity).toMatchObject({
      title: "Run",
      minutes: 0,
      isDone: false,
      doneAt: null,
      categoryId: null,
    });
  });

  it("records when an activity is created already done", async () => {
    const { record: activity } = await service.create(USER, {
      date: DAY,
      title: "Run",
      isDone: true,
    });

    expect(activity.doneAt).toEqual(NOW);
  });

  it("accepts the user's own activity category", async () => {
    const category = await createCategory(USER);

    const { record: activity } = await service.create(USER, {
      date: DAY,
      title: "Run",
      categoryId: category.id,
    });

    expect(activity.categoryId).toBe(category.id);
  });

  it("rejects an impossible calendar day", async () => {
    await expect(service.create(USER, { date: "2026-02-30", title: "Run" })).rejects.toMatchObject({
      fieldErrors: [{ path: "/body/date" }],
    });
    await expect(service.list(USER, { date: "2026-13-01", limit: 2 })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.summarizeDay(USER, "2026-02-30")).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects a blank title", async () => {
    await expect(service.create(USER, { date: DAY, title: "  " })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("rejects another user's, a missing or a non-activity category the same way", async () => {
    const othersCategory = await createCategory(OTHER_USER);
    const expenseCategory = await createCategory(USER, "EXPENSE");

    for (const categoryId of [othersCategory.id, expenseCategory.id, "missing"]) {
      await expect(
        service.create(USER, { date: DAY, title: "Run", categoryId }),
      ).rejects.toMatchObject({ fieldErrors: [{ path: "/body/categoryId" }] });
    }
    expect(activities.activities.size).toBe(0);
  });
});

describe("update", () => {
  it("sets doneAt on tick, keeps it on a repeat tick and clears it on untick", async () => {
    const { record: activity } = await service.create(USER, { date: DAY, title: "Run" });

    const ticked = await service.update(USER, activity.id, { isDone: true });
    clock.advanceMs(60_000);
    const tickedAgain = await service.update(USER, activity.id, { isDone: true });
    const unticked = await service.update(USER, activity.id, { isDone: false });

    expect(ticked.doneAt).toEqual(NOW);
    expect(tickedAgain.doneAt).toEqual(NOW);
    expect(unticked).toMatchObject({ isDone: false, doneAt: null });
  });

  it("edits fields and removes the category with null", async () => {
    const category = await createCategory(USER);
    const { record: activity } = await service.create(USER, {
      date: DAY,
      title: "Run",
      categoryId: category.id,
    });

    const updated = await service.update(USER, activity.id, {
      title: " Long run ",
      minutes: 45,
      date: "2026-11-29",
      categoryId: null,
    });

    expect(updated).toMatchObject({
      title: "Long run",
      minutes: 45,
      date: "2026-11-29",
      categoryId: null,
    });
  });

  it("treats another user's activity as not found", async () => {
    const { record: activity } = await service.create(OTHER_USER, { date: DAY, title: "Run" });

    await expect(service.update(USER, activity.id, { isDone: true })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await expect(service.delete(USER, activity.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it("rejects a category that is not one of the user's activity categories", async () => {
    const { record: activity } = await service.create(USER, { date: DAY, title: "Run" });
    const expenseCategory = await createCategory(USER, "EXPENSE");

    await expect(
      service.update(USER, activity.id, { categoryId: expenseCategory.id }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("delete", () => {
  it("removes the activity", async () => {
    const { record: activity } = await service.create(USER, { date: DAY, title: "Run" });

    await service.delete(USER, activity.id);

    await expect(activities.findById(USER, activity.id)).resolves.toBeNull();
  });
});

describe("list", () => {
  it("returns one day's activities oldest first, a page at a time", async () => {
    for (const title of ["First", "Second", "Third"]) {
      await service.create(USER, { date: DAY, title });
    }
    await service.create(USER, { date: "2026-11-27", title: "Yesterday" });
    await service.create(OTHER_USER, { date: DAY, title: "Not mine" });

    const first = await service.list(USER, { date: DAY, limit: 2 });
    const second = await service.list(USER, {
      date: DAY,
      limit: 2,
      cursor: first.nextCursor ?? undefined,
    });

    expect(first.items.map((activity) => activity.title)).toEqual(["First", "Second"]);
    expect(second.items.map((activity) => activity.title)).toEqual(["Third"]);
    expect(second.nextCursor).toBeNull();
  });

  it("rejects a cursor with a bad timestamp", async () => {
    const cursor = encodeCursor(["not-a-date", "id"]);

    await expect(service.list(USER, { date: DAY, cursor, limit: 2 })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});

describe("summarizeDay", () => {
  it("counts done and total activities and their minutes", async () => {
    await service.create(USER, { date: DAY, title: "Run", minutes: 30, isDone: true });
    await service.create(USER, { date: DAY, title: "Read", minutes: 20 });
    await service.create(USER, { date: "2026-11-27", title: "Other day", minutes: 99 });

    await expect(service.summarizeDay(USER, DAY)).resolves.toEqual({
      date: DAY,
      totalCount: 2,
      doneCount: 1,
      minutesLogged: 30,
      minutesPlanned: 50,
    });
  });

  it("returns zeros for an empty day", async () => {
    await expect(service.summarizeDay(USER, DAY)).resolves.toMatchObject({
      totalCount: 0,
      doneCount: 0,
      minutesLogged: 0,
      minutesPlanned: 0,
    });
  });
});

describe("moveUnfinished", () => {
  it("moves only the day's unfinished activities of this user", async () => {
    const { record: left } = await service.create(USER, { date: DAY, title: "Left over" });
    const { record: done } = await service.create(USER, { date: DAY, title: "Done", isDone: true });
    const { record: theirs } = await service.create(OTHER_USER, { date: DAY, title: "Theirs" });

    await expect(service.moveUnfinished(USER, DAY, "2026-11-29")).resolves.toBe(1);

    expect((await activities.findById(USER, left.id))?.date).toBe("2026-11-29");
    expect((await activities.findById(USER, done.id))?.date).toBe(DAY);
    expect((await activities.findById(OTHER_USER, theirs.id))?.date).toBe(DAY);
  });

  it("refuses the same day twice and impossible days", async () => {
    await expect(service.moveUnfinished(USER, DAY, DAY)).rejects.toThrow(ValidationError);
    await expect(service.moveUnfinished(USER, "2026-02-30", DAY)).rejects.toThrow(ValidationError);
  });
});

describe("create with a device-made ID", () => {
  it("saves with that ID and reports it as new", async () => {
    const result = await service.create(USER, { id: CLIENT_ID, date: DAY, title: "Run" });

    expect(result).toMatchObject({ isNew: true, record: { id: CLIENT_ID, title: "Run" } });
  });

  it("returns the saved activity unchanged when the same save is retried", async () => {
    await service.create(USER, { id: CLIENT_ID, date: DAY, title: "Run" });

    const retry = await service.create(USER, { id: CLIENT_ID, date: DAY, title: "Changed" });

    expect(retry).toMatchObject({ isNew: false, record: { id: CLIENT_ID, title: "Run" } });
    expect((await service.list(USER, { date: DAY, limit: 50 })).items).toHaveLength(1);
  });

  it("still answers a retry after the activity's category was deleted", async () => {
    const category = await createCategory(USER);
    await service.create(USER, { id: CLIENT_ID, date: DAY, title: "Run", categoryId: category.id });
    await categories.delete(USER, category.id);

    const retry = await service.create(USER, {
      id: CLIENT_ID,
      date: DAY,
      title: "Run",
      categoryId: category.id,
    });

    expect(retry.isNew).toBe(false);
  });

  it("refuses an ID another user already has", async () => {
    await service.create(OTHER_USER, { id: CLIENT_ID, date: DAY, title: "Theirs" });

    await expect(
      service.create(USER, { id: CLIENT_ID, date: DAY, title: "Mine" }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("checks the body as usual for a new ID", async () => {
    await expect(
      service.create(USER, { id: CLIENT_ID, date: DAY, title: "  " }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
