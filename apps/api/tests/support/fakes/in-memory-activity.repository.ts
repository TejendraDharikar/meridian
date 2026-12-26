import { randomUUID } from "node:crypto";
import type { CalendarDate } from "../../../src/lib/calendar-date.js";
import type {
  ActivityChanges,
  ActivityDayTotals,
  ActivityListQuery,
  ActivityRecord,
  ActivityRepository,
  NewActivity,
} from "../../../src/repositories/activity.repository.js";

interface StoredActivity {
  userId: string;
  record: ActivityRecord;
}

function compareByCreatedAtThenId(
  a: Pick<ActivityRecord, "createdAt" | "id">,
  b: Pick<ActivityRecord, "createdAt" | "id">,
): number {
  const byTime = a.createdAt.getTime() - b.createdAt.getTime();
  if (byTime !== 0) return byTime;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

export class InMemoryActivityRepository implements ActivityRepository {
  readonly activities = new Map<string, StoredActivity>();
  /** Each new row is 1 ms newer than the last, so sort order is predictable in tests. */
  private nextCreatedAt = new Date("2026-11-28T00:00:00Z").getTime();

  listForDay(
    userId: string,
    date: CalendarDate,
    { after, take }: ActivityListQuery,
  ): Promise<ActivityRecord[]> {
    const rows = this.recordsFor(userId)
      .filter((activity) => activity.date === date)
      .filter((activity) => !after || compareByCreatedAtThenId(activity, after) > 0)
      .sort(compareByCreatedAtThenId)
      .slice(0, take);
    return Promise.resolve(rows);
  }

  findById(userId: string, activityId: string): Promise<ActivityRecord | null> {
    const stored = this.activities.get(activityId);
    return Promise.resolve(stored?.userId === userId ? stored.record : null);
  }

  create(userId: string, activity: NewActivity): Promise<ActivityRecord> {
    return Promise.resolve(this.store(userId, randomUUID(), activity));
  }

  createWithId(
    userId: string,
    id: string,
    activity: NewActivity,
  ): Promise<ActivityRecord | undefined> {
    if (this.activities.has(id)) return Promise.resolve(undefined);
    return Promise.resolve(this.store(userId, id, activity));
  }

  private store(userId: string, id: string, activity: NewActivity): ActivityRecord {
    const createdAt = new Date(this.nextCreatedAt++);
    const record: ActivityRecord = {
      id,
      createdAt,
      updatedAt: createdAt,
      routineId: null,
      ...activity,
    };
    this.activities.set(record.id, { userId, record });
    return record;
  }

  /** Test helper: links a stored activity to the routine that added it. */
  markRoutine(activityId: string, routineId: string): void {
    const stored = this.activities.get(activityId);
    if (stored)
      this.activities.set(activityId, { ...stored, record: { ...stored.record, routineId } });
  }

  update(
    userId: string,
    activityId: string,
    changes: ActivityChanges,
  ): Promise<ActivityRecord | null> {
    const stored = this.activities.get(activityId);
    if (stored?.userId !== userId) return Promise.resolve(null);
    const record = { ...stored.record, ...changes, updatedAt: new Date() };
    this.activities.set(activityId, { userId, record });
    return Promise.resolve(record);
  }

  moveUnfinished(userId: string, fromDate: string, toDate: string): Promise<number> {
    let moved = 0;
    for (const [id, stored] of this.activities) {
      if (stored.userId !== userId || stored.record.date !== fromDate || stored.record.isDone) {
        continue;
      }
      this.activities.set(id, { userId, record: { ...stored.record, date: toDate } });
      moved++;
    }
    return Promise.resolve(moved);
  }

  delete(userId: string, activityId: string): Promise<boolean> {
    if (this.activities.get(activityId)?.userId !== userId) return Promise.resolve(false);
    this.activities.delete(activityId);
    return Promise.resolve(true);
  }

  totalsForDay(userId: string, date: CalendarDate): Promise<ActivityDayTotals> {
    const day = this.recordsFor(userId).filter((activity) => activity.date === date);
    const done = day.filter((activity) => activity.isDone);
    const sumMinutes = (rows: ActivityRecord[]) =>
      rows.reduce((total, activity) => total + activity.minutes, 0);
    return Promise.resolve({
      totalCount: day.length,
      doneCount: done.length,
      minutesLogged: sumMinutes(done),
      minutesPlanned: sumMinutes(day),
    });
  }

  private recordsFor(userId: string): ActivityRecord[] {
    return [...this.activities.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record);
  }
}
