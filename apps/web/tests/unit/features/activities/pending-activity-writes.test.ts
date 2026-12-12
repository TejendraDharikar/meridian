import { describe, expect, it } from "vitest";
import { ACTIVITY_WRITE } from "@/features/activities/api/activity-writes";
import {
  type PendingActivityWrite,
  readPendingActivityWrite,
  summarizeDay,
  waitingActivityIds,
  withPendingActivityWrites,
} from "@/features/activities/pending-activity-writes";
import { makeActivity, TEST_DAY } from "@tests/support/activity-fixtures";

const SUBMITTED_AT = Date.parse("2026-11-28T09:00:00.000Z");
const NEW_ID = "019ac9a0-1c00-7000-8000-000000000001";

function create(overrides: Partial<{ date: string; isDone: boolean; minutes: number }> = {}) {
  return {
    kind: "create",
    activity: { id: NEW_ID, date: TEST_DAY, title: "Stretch", ...overrides },
    submittedAt: SUBMITTED_AT,
  } satisfies PendingActivityWrite;
}

function update(activityId: string, changes: Record<string, unknown>) {
  return {
    kind: "update",
    activityId,
    changes,
    submittedAt: SUBMITTED_AT,
  } satisfies PendingActivityWrite;
}

describe("readPendingActivityWrite", () => {
  it("reads each kind of save from its variables", () => {
    expect(
      readPendingActivityWrite(
        ACTIVITY_WRITE.create,
        { body: { id: NEW_ID, date: TEST_DAY, title: "Stretch" }, queuedWhileOffline: true },
        SUBMITTED_AT,
      ),
    ).toEqual(create());
    expect(
      readPendingActivityWrite(
        ACTIVITY_WRITE.update,
        { params: { path: { activityId: "a1" } }, body: { isDone: true } },
        SUBMITTED_AT,
      ),
    ).toEqual(update("a1", { isDone: true }));
    expect(
      readPendingActivityWrite(
        ACTIVITY_WRITE.delete,
        { params: { path: { activityId: "a1" } } },
        0,
      ),
    ).toEqual({ kind: "delete", activityId: "a1" });
  });

  it("ignores other saves and variables in an unexpected shape", () => {
    expect(readPendingActivityWrite("createTransaction", { body: {} }, 0)).toBeUndefined();
    expect(
      readPendingActivityWrite(ACTIVITY_WRITE.create, { body: { title: 1 } }, 0),
    ).toBeUndefined();
    expect(readPendingActivityWrite(ACTIVITY_WRITE.delete, undefined, 0)).toBeUndefined();
  });
});

describe("withPendingActivityWrites", () => {
  it("adds a new activity for the day at the end, with the server's defaults", () => {
    const run = makeActivity({ title: "Run" });

    const items = withPendingActivityWrites([run], [create()], TEST_DAY);

    expect(items.map((activity) => activity.title)).toEqual(["Run", "Stretch"]);
    expect(items[1]).toMatchObject({
      id: NEW_ID,
      minutes: 0,
      isDone: false,
      doneAt: null,
      categoryId: null,
      routineId: null,
      createdAt: "2026-11-28T09:00:00.000Z",
    });
  });

  it("shows a new activity once when the server already has it from an earlier send", () => {
    const saved = makeActivity({ id: NEW_ID, title: "Stretch" });

    const items = withPendingActivityWrites([saved], [create()], TEST_DAY);

    expect(items.map((activity) => activity.id)).toEqual([NEW_ID]);
  });

  it("leaves out a new activity for another day", () => {
    expect(withPendingActivityWrites([], [create({ date: "2026-11-29" })], TEST_DAY)).toEqual([]);
  });

  it("ticks and unticks as the server would, keeping the first tick's time", () => {
    const run = makeActivity({ title: "Run" });
    const ticked = withPendingActivityWrites([run], [update(run.id, { isDone: true })], TEST_DAY);
    expect(ticked[0]).toMatchObject({ isDone: true, doneAt: "2026-11-28T09:00:00.000Z" });

    const done = makeActivity({ isDone: true, doneAt: "2026-11-28T05:00:00.000Z" });
    expect(
      withPendingActivityWrites([done], [update(done.id, { isDone: true })], TEST_DAY)[0]?.doneAt,
    ).toBe("2026-11-28T05:00:00.000Z");
    expect(
      withPendingActivityWrites([done], [update(done.id, { isDone: false })], TEST_DAY)[0],
    ).toMatchObject({ isDone: false, doneAt: null });
  });

  it("removes or clears the category as asked", () => {
    const run = makeActivity({ categoryId: "c1" });

    expect(
      withPendingActivityWrites([run], [update(run.id, { categoryId: null })], TEST_DAY)[0]
        ?.categoryId,
    ).toBeNull();
    expect(
      withPendingActivityWrites([run], [update(run.id, { title: "Jog" })], TEST_DAY)[0],
    ).toMatchObject({ title: "Jog", categoryId: "c1" });
  });

  it("moves an activity off the day, and onto it from another cached day", () => {
    const run = makeActivity({ title: "Run" });
    const moveAway = [update(run.id, { date: "2026-11-29" })];
    expect(withPendingActivityWrites([run], moveAway, TEST_DAY)).toEqual([]);

    const known = new Map([[run.id, run]]);
    expect(withPendingActivityWrites([], moveAway, "2026-11-29", known)).toEqual([
      expect.objectContaining({ id: run.id, date: "2026-11-29" }),
    ]);
  });

  it("removes a deleted activity, including one added while offline", () => {
    const run = makeActivity();
    const writes: PendingActivityWrite[] = [
      create(),
      { kind: "delete", activityId: run.id },
      { kind: "delete", activityId: NEW_ID },
    ];

    expect(withPendingActivityWrites([run], writes, TEST_DAY)).toEqual([]);
  });

  it("applies saves in order: add, then edit, then tick", () => {
    const writes: PendingActivityWrite[] = [
      create({ minutes: 10 }),
      update(NEW_ID, { minutes: 20 }),
      update(NEW_ID, { isDone: true }),
    ];

    expect(withPendingActivityWrites([], writes, TEST_DAY)[0]).toMatchObject({
      minutes: 20,
      isDone: true,
    });
  });

  it("ignores an edit to an activity it does not know", () => {
    const run = makeActivity();

    expect(withPendingActivityWrites([run], [update("unknown", { title: "X" })], TEST_DAY)).toEqual(
      [run],
    );
  });
});

describe("summarizeDay", () => {
  it("counts done activities and minutes as the server does", () => {
    const items = [
      makeActivity({ minutes: 30, isDone: true }),
      makeActivity({ minutes: 90, isDone: false }),
    ];

    expect(summarizeDay(TEST_DAY, items)).toEqual({
      date: TEST_DAY,
      totalCount: 2,
      doneCount: 1,
      minutesLogged: 30,
      minutesPlanned: 120,
    });
  });
});

describe("waitingActivityIds", () => {
  it("lists every activity a waiting save touches", () => {
    expect(waitingActivityIds([create(), { kind: "delete", activityId: "a1" }])).toEqual(
      new Set([NEW_ID, "a1"]),
    );
  });
});
