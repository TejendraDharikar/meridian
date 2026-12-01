import { randomUUID } from "node:crypto";
import type { CalendarDate } from "../../../src/lib/calendar-date.js";
import type {
  NewRoutine,
  RoutineChanges,
  RoutineRecord,
  RoutineRepository,
} from "../../../src/repositories/routine.repository.js";
import type { InMemoryActivityRepository } from "./in-memory-activity.repository.js";

interface StoredRoutine {
  userId: string;
  record: RoutineRecord;
}

/** Routines in memory; applying one writes into the in-memory activities like the real one. */
export class InMemoryRoutineRepository implements RoutineRepository {
  readonly routines = new Map<string, StoredRoutine>();
  /** (routine, day) pairs already applied, like the RoutineOccurrence table. */
  private readonly occurrences = new Set<string>();

  constructor(private readonly activities: InMemoryActivityRepository) {}

  list(userId: string): Promise<RoutineRecord[]> {
    return Promise.resolve(this.recordsFor(userId).sort((a, b) => a.title.localeCompare(b.title)));
  }

  findById(userId: string, id: string): Promise<RoutineRecord | null> {
    const stored = this.routines.get(id);
    return Promise.resolve(stored?.userId === userId ? stored.record : null);
  }

  listActiveOn(userId: string, weekday: number): Promise<RoutineRecord[]> {
    return Promise.resolve(
      this.recordsFor(userId).filter(
        (routine) => routine.pausedAt === null && routine.weekdays.includes(weekday),
      ),
    );
  }

  create(userId: string, routine: NewRoutine): Promise<RoutineRecord> {
    const now = new Date();
    const record = { id: randomUUID(), pausedAt: null, createdAt: now, updatedAt: now, ...routine };
    this.routines.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  async update(userId: string, id: string, changes: RoutineChanges): Promise<RoutineRecord | null> {
    const existing = await this.findById(userId, id);
    if (!existing) return null;
    const record = { ...existing, ...changes, updatedAt: new Date() };
    this.routines.set(id, { userId, record });
    return record;
  }

  delete(userId: string, id: string): Promise<boolean> {
    if (this.routines.get(id)?.userId !== userId) return Promise.resolve(false);
    this.routines.delete(id);
    return Promise.resolve(true);
  }

  async applyToDay(userId: string, routine: RoutineRecord, date: CalendarDate): Promise<boolean> {
    const key = `${routine.id}:${date}`;
    if (this.occurrences.has(key)) return false;
    this.occurrences.add(key);
    const activity = await this.activities.create(userId, {
      date,
      title: routine.title,
      categoryId: routine.categoryId,
      minutes: routine.minutes,
      isDone: false,
      doneAt: null,
    });
    this.activities.markRoutine(activity.id, routine.id);
    return true;
  }

  private recordsFor(userId: string): RoutineRecord[] {
    return [...this.routines.values()]
      .filter((stored) => stored.userId === userId)
      .map((stored) => stored.record);
  }
}
