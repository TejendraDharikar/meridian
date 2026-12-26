import { beforeEach, describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../../src/errors/app-errors.js";
import { isoWeekday } from "../../../src/lib/calendar-date.js";
import { RoutineService } from "../../../src/services/routine.service.js";
import { FakeClock } from "../../support/fakes/fake-clock.js";
import { InMemoryActivityRepository } from "../../support/fakes/in-memory-activity.repository.js";
import { InMemoryCategoryRepository } from "../../support/fakes/in-memory-category.repository.js";
import { InMemoryRoutineRepository } from "../../support/fakes/in-memory-routine.repository.js";
import { InMemoryUserRepository } from "../../support/fakes/in-memory-user.repository.js";

// Sunday 29 November 2026, 11:45 in Kathmandu.
const TODAY = "2026-11-29";
const MONDAY = "2026-11-30";
const EVERY_DAY = [1, 2, 3, 4, 5, 6, 7];
const WEEKDAYS = [1, 2, 3, 4, 5];

let activities: InMemoryActivityRepository;
let categories: InMemoryCategoryRepository;
let service: RoutineService;
let userId: string;
let otherUserId: string;

beforeEach(async () => {
  activities = new InMemoryActivityRepository();
  categories = new InMemoryCategoryRepository();
  const users = new InMemoryUserRepository();
  service = new RoutineService({
    routines: new InMemoryRoutineRepository(activities),
    categories,
    users,
    clock: new FakeClock(new Date("2026-11-29T06:00:00Z")),
  });
  userId = (await users.create({ email: "a@b.test", displayName: "A" })).id;
  otherUserId = (await users.create({ email: "c@d.test", displayName: "C" })).id;
});

async function titlesOn(date: string, owner = userId): Promise<string[]> {
  const rows = await activities.listForDay(owner, date, { take: 100 });
  return rows.map((row) => row.title);
}

describe("isoWeekday", () => {
  it("numbers Monday 1 to Sunday 7", () => {
    expect(isoWeekday(MONDAY)).toBe(1);
    expect(isoWeekday(TODAY)).toBe(7);
  });
});

describe("create", () => {
  it("trims the title, sorts the days and defaults to 0 minutes", async () => {
    const routine = await service.create(userId, { title: " Run ", weekdays: [5, 1, 3] });

    expect(routine).toMatchObject({
      title: "Run",
      weekdays: [1, 3, 5],
      minutes: 0,
      pausedAt: null,
    });
  });

  it("refuses a blank title and a category that is not an activity category", async () => {
    const food = await categories.create(userId, {
      kind: "EXPENSE",
      name: "Food",
      color: "#111111",
    });

    await expect(service.create(userId, { title: "  ", weekdays: [1] })).rejects.toThrow(
      ValidationError,
    );
    await expect(
      service.create(userId, { title: "Run", weekdays: [1], categoryId: food.id }),
    ).rejects.toThrow(ValidationError);
  });
});

describe("applyToDay", () => {
  it("adds each active routine due that weekday, once", async () => {
    await service.create(userId, { title: "Morning run", weekdays: EVERY_DAY, minutes: 30 });
    await service.create(userId, { title: "Stand-up", weekdays: WEEKDAYS });

    await expect(service.applyToDay(userId, TODAY)).resolves.toBe(1);
    await expect(service.applyToDay(userId, TODAY)).resolves.toBe(0);
    await expect(service.applyToDay(userId, MONDAY)).resolves.toBe(2);

    expect(await titlesOn(TODAY)).toEqual(["Morning run"]);
    expect((await titlesOn(MONDAY)).sort()).toEqual(["Morning run", "Stand-up"]);
    const [run] = await activities.listForDay(userId, TODAY, { take: 1 });
    expect(run).toMatchObject({ minutes: 30, isDone: false });
    expect(run?.routineId).not.toBeNull();
  });

  it("does not bring back an activity the user deleted", async () => {
    await service.create(userId, { title: "Morning run", weekdays: EVERY_DAY });
    await service.applyToDay(userId, TODAY);
    const [run] = await activities.listForDay(userId, TODAY, { take: 1 });
    await activities.delete(userId, run?.id ?? "");

    await expect(service.applyToDay(userId, TODAY)).resolves.toBe(0);
    expect(await titlesOn(TODAY)).toEqual([]);
  });

  it("skips paused routines and adds them again once resumed", async () => {
    const routine = await service.create(userId, { title: "Read", weekdays: EVERY_DAY });
    await service.pause(userId, routine.id);

    await expect(service.applyToDay(userId, TODAY)).resolves.toBe(0);
    await service.resume(userId, routine.id);
    await expect(service.applyToDay(userId, TODAY)).resolves.toBe(1);
  });

  it("refuses past days, so missed days are not filled in", async () => {
    await expect(service.applyToDay(userId, "2026-11-28")).rejects.toThrow(ValidationError);
  });

  it("leaves other users alone", async () => {
    await service.create(otherUserId, { title: "Theirs", weekdays: EVERY_DAY });

    await expect(service.applyToDay(userId, TODAY)).resolves.toBe(0);
  });
});

describe("update, pause and delete", () => {
  it("changes what the routine adds from then on, and keeps what it added", async () => {
    const routine = await service.create(userId, { title: "Run", weekdays: EVERY_DAY });
    await service.applyToDay(userId, TODAY);

    await service.update(userId, routine.id, { title: "Long run", weekdays: [1], minutes: 60 });
    await service.applyToDay(userId, MONDAY);

    expect(await titlesOn(TODAY)).toEqual(["Run"]);
    expect(await titlesOn(MONDAY)).toEqual(["Long run"]);
  });

  it("returns not found for another user's routine", async () => {
    const theirs = await service.create(otherUserId, { title: "Theirs", weekdays: [1] });

    await expect(service.update(userId, theirs.id, { minutes: 5 })).rejects.toThrow(NotFoundError);
    await expect(service.pause(userId, theirs.id)).rejects.toThrow(NotFoundError);
    await expect(service.resume(userId, theirs.id)).rejects.toThrow(NotFoundError);
    await expect(service.delete(userId, theirs.id)).rejects.toThrow(NotFoundError);
  });
});
