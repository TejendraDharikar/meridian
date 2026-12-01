import type { PrismaClient } from "../db/prisma-client.js";
import { type CalendarDate, toDateColumn } from "../lib/calendar-date.js";

export interface RoutineRecord {
  id: string;
  title: string;
  categoryId: string | null;
  minutes: number;
  /** ISO days of the week, 1 = Monday to 7 = Sunday, ascending. */
  weekdays: number[];
  pausedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type NewRoutine = Pick<RoutineRecord, "title" | "categoryId" | "minutes" | "weekdays">;
export type RoutineChanges = Partial<NewRoutine & Pick<RoutineRecord, "pausedAt">>;

export interface RoutineRepository {
  /** Sorted by title. */
  list(userId: string): Promise<RoutineRecord[]>;
  findById(userId: string, id: string): Promise<RoutineRecord | null>;
  /** Unpaused routines that come back on this ISO weekday. */
  listActiveOn(userId: string, weekday: number): Promise<RoutineRecord[]>;
  create(userId: string, routine: NewRoutine): Promise<RoutineRecord>;
  /** Returns null when the routine does not exist for this user. */
  update(userId: string, id: string, changes: RoutineChanges): Promise<RoutineRecord | null>;
  /** Returns false when the routine does not exist for this user. */
  delete(userId: string, id: string): Promise<boolean>;
  /**
   * Adds the routine's activity to the day unless the routine was already applied to it (even if
   * that activity was deleted since). Returns whether it was added.
   */
  applyToDay(userId: string, routine: RoutineRecord, date: CalendarDate): Promise<boolean>;
}

const ROUTINE_FIELDS = {
  id: true,
  title: true,
  categoryId: true,
  minutes: true,
  weekdays: true,
  pausedAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export class PrismaRoutineRepository implements RoutineRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string): Promise<RoutineRecord[]> {
    return this.prisma.routine.findMany({
      where: { userId },
      orderBy: [{ title: "asc" }, { id: "asc" }],
      select: ROUTINE_FIELDS,
    });
  }

  findById(userId: string, id: string): Promise<RoutineRecord | null> {
    return this.prisma.routine.findFirst({ where: { id, userId }, select: ROUTINE_FIELDS });
  }

  listActiveOn(userId: string, weekday: number): Promise<RoutineRecord[]> {
    return this.prisma.routine.findMany({
      where: { userId, pausedAt: null, weekdays: { has: weekday } },
      orderBy: [{ title: "asc" }, { id: "asc" }],
      select: ROUTINE_FIELDS,
    });
  }

  create(userId: string, routine: NewRoutine): Promise<RoutineRecord> {
    return this.prisma.routine.create({ data: { ...routine, userId }, select: ROUTINE_FIELDS });
  }

  async update(userId: string, id: string, changes: RoutineChanges): Promise<RoutineRecord | null> {
    const { count } = await this.prisma.routine.updateMany({
      where: { id, userId },
      data: changes,
    });
    return count === 0 ? null : this.findById(userId, id);
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.routine.deleteMany({ where: { id, userId } });
    return count > 0;
  }

  applyToDay(userId: string, routine: RoutineRecord, date: CalendarDate): Promise<boolean> {
    const day = toDateColumn(date);
    return this.prisma.$transaction(async (tx) => {
      // skipDuplicates rather than catching the unique error, which would abort the transaction.
      const { count } = await tx.routineOccurrence.createMany({
        data: [{ routineId: routine.id, date: day }],
        skipDuplicates: true,
      });
      if (count === 0) return false;
      await tx.activity.create({
        data: {
          userId,
          date: day,
          title: routine.title,
          categoryId: routine.categoryId,
          minutes: routine.minutes,
          routineId: routine.id,
        },
      });
      return true;
    });
  }
}
