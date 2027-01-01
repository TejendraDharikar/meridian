import { ACTIVITY_WRITE } from "@/features/today/activity-writes";
import {
  readPendingActivityWrite,
  withPendingActivityWrites,
  type PendingActivityWrite,
} from "@/features/today/pending-activity-writes";
import { makeActivity } from "@tests/support/api-data";

const DAY = "2026-12-12";
const OTHER_DAY = "2026-12-13";
const SUBMITTED_AT = Date.parse("2026-12-12T09:00:00.000Z");
const NEW_ID = "019ac9a0-1c00-7000-8000-000000000001";

function create(date = DAY): PendingActivityWrite {
  return {
    kind: "create",
    activity: { id: NEW_ID, date, title: "Stretch" },
    submittedAt: SUBMITTED_AT,
  };
}

function update(
  activityId: string,
  changes: {
    title?: string;
    minutes?: number;
    isDone?: boolean;
    date?: string;
    categoryId?: string | null;
  },
): PendingActivityWrite {
  return { kind: "update", activityId, changes, submittedAt: SUBMITTED_AT };
}

function tick(activityId: string, isDone: boolean): PendingActivityWrite {
  return update(activityId, { isDone });
}

describe("readPendingActivityWrite", () => {
  it("reads an add, an edit and a delete from their variables", () => {
    expect(
      readPendingActivityWrite(
        ACTIVITY_WRITE.create,
        { body: { id: NEW_ID, date: DAY, title: "Stretch" }, queuedWhileOffline: true },
        SUBMITTED_AT,
      ),
    ).toEqual(create());
    expect(
      readPendingActivityWrite(
        ACTIVITY_WRITE.update,
        { params: { path: { activityId: "a1" } }, body: { isDone: true } },
        SUBMITTED_AT,
      ),
    ).toEqual(tick("a1", true));
    expect(
      readPendingActivityWrite(
        ACTIVITY_WRITE.update,
        { params: { path: { activityId: "a1" } }, body: { title: "Walk", minutes: 20 } },
        SUBMITTED_AT,
      ),
    ).toEqual(update("a1", { title: "Walk", minutes: 20 }));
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
    expect(readPendingActivityWrite(ACTIVITY_WRITE.create, { body: { title: 1 } }, 0)).toBe(
      undefined,
    );
    expect(
      readPendingActivityWrite(ACTIVITY_WRITE.update, { params: {}, body: { isDone: true } }, 0),
    ).toBeUndefined();
  });
});

describe("withPendingActivityWrites", () => {
  it("adds a new activity to its own day only, last, as the server orders them", () => {
    const run = makeActivity({ title: "Run", date: DAY });

    expect(withPendingActivityWrites([run], [create()], DAY).map((a) => a.title)).toEqual([
      "Run",
      "Stretch",
    ]);
    expect(withPendingActivityWrites([run], [create(OTHER_DAY)], DAY)).toEqual([run]);
  });

  it("shows an add once when the server already holds it", () => {
    const saved = makeActivity({ id: NEW_ID, title: "Stretch", date: DAY });

    expect(withPendingActivityWrites([saved], [create()], DAY)).toHaveLength(1);
  });

  it("ticks and unticks, setting doneAt as the server does", () => {
    const run = makeActivity({ title: "Run", date: DAY });

    const [ticked] = withPendingActivityWrites([run], [tick(run.id, true)], DAY);
    expect(ticked).toMatchObject({ isDone: true, doneAt: new Date(SUBMITTED_AT).toISOString() });
    const [unticked] = withPendingActivityWrites(
      [run],
      [tick(run.id, true), tick(run.id, false)],
      DAY,
    );
    expect(unticked).toMatchObject({ isDone: false, doneAt: null });
  });

  it("changes the title and minutes, keeping the tick", () => {
    const run = makeActivity({ title: "Run", minutes: 30, isDone: true, date: DAY });

    const [edited] = withPendingActivityWrites(
      [run],
      [update(run.id, { title: "Long run", minutes: 60 })],
      DAY,
    );

    expect(edited).toMatchObject({ title: "Long run", minutes: 60, isDone: true });
  });

  it("removes the category when asked, and otherwise keeps it", () => {
    const run = makeActivity({ date: DAY, categoryId: "c1" });
    const edited = (changes: Parameters<typeof update>[1]) =>
      withPendingActivityWrites([run], [update(run.id, changes)], DAY)[0];

    expect(edited({ categoryId: null })?.categoryId).toBeNull();
    expect(edited({ title: "Jog" })?.categoryId).toBe("c1");
  });

  it("moves an activity off the day, and onto it from another day on the phone", () => {
    const run = makeActivity({ title: "Run", date: DAY });
    const move = [update(run.id, { date: OTHER_DAY })];

    expect(withPendingActivityWrites([run], move, DAY)).toEqual([]);
    expect(withPendingActivityWrites([], move, OTHER_DAY, new Map([[run.id, run]]))).toEqual([
      expect.objectContaining({ id: run.id, date: OTHER_DAY }),
    ]);
  });

  it("moves an activity added offline", () => {
    const writes = [create(), update(NEW_ID, { date: OTHER_DAY })];

    expect(withPendingActivityWrites([], writes, DAY)).toEqual([]);
    expect(withPendingActivityWrites([], writes, OTHER_DAY)).toHaveLength(1);
  });

  it("removes a deleted activity, including one added offline", () => {
    const run = makeActivity({ title: "Run", date: DAY });
    const writes: PendingActivityWrite[] = [
      create(),
      { kind: "delete", activityId: run.id },
      { kind: "delete", activityId: NEW_ID },
    ];

    expect(withPendingActivityWrites([run], writes, DAY)).toEqual([]);
  });

  it("ticks an activity added offline", () => {
    const [added] = withPendingActivityWrites([], [create(), tick(NEW_ID, true)], DAY);

    expect(added).toMatchObject({ title: "Stretch", isDone: true });
  });
});
