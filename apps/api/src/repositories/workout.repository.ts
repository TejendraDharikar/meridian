import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import {
  type CalendarDate,
  type DateRange,
  fromDateColumn,
  toDateColumn,
} from "../lib/calendar-date.js";
import type { MuscleGroup } from "./exercise.repository.js";

/** The exercise's kind decides which numbers are filled; the rest are null. */
export interface SetNumbers {
  reps: number | null;
  weightGrams: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

export interface WorkoutExercise {
  exerciseId: string;
  sets: SetNumbers[];
}

export interface NewWorkout {
  date: CalendarDate;
  name: string;
  minutes: number;
  notes: string | null;
  /** In the order they were done; each exercise appears once. */
  exercises: WorkoutExercise[];
}

export interface WorkoutRecord extends NewWorkout {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Position in the newest-first order; the next page starts after it. */
export interface WorkoutPosition {
  date: CalendarDate;
  id: string;
}

export interface WorkoutListQuery {
  after?: WorkoutPosition | undefined;
  take: number;
}

/** A set of one exercise with the workout it belongs to. */
export interface DatedSet extends SetNumbers {
  workoutId: string;
  date: CalendarDate;
}

export interface WorkoutDay {
  date: CalendarDate;
  minutes: number;
}

export interface TrainingSet {
  date: CalendarDate;
  reps: number | null;
  weightGrams: number | null;
  muscleGroup: MuscleGroup;
}

export interface WorkoutRepository {
  /** Newest day first. */
  list(userId: string, query: WorkoutListQuery): Promise<WorkoutRecord[]>;
  findById(userId: string, id: string): Promise<WorkoutRecord | null>;
  create(userId: string, workout: NewWorkout): Promise<WorkoutRecord>;
  /** Creates with a device-made ID; undefined when the ID is already taken. */
  createWithId(userId: string, id: string, workout: NewWorkout): Promise<WorkoutRecord | undefined>;
  /** Replaces the workout and all its sets. Returns null when it does not exist for this user. */
  replace(userId: string, id: string, workout: NewWorkout): Promise<WorkoutRecord | null>;
  /** Returns false when it does not exist for this user. Its sets go with it. */
  delete(userId: string, id: string): Promise<boolean>;
  /** Every set of one exercise, oldest workout first and in order within it. */
  listSetsOfExercise(userId: string, exerciseId: string): Promise<DatedSet[]>;
  /** One row per workout in the range. */
  listWorkoutDays(userId: string, range: DateRange): Promise<WorkoutDay[]>;
  listTrainingSets(userId: string, range: DateRange): Promise<TrainingSet[]>;
}

const SET_FIELDS = {
  reps: true,
  weightGrams: true,
  durationSeconds: true,
  distanceMeters: true,
} as const;

const WORKOUT_FIELDS = {
  id: true,
  date: true,
  name: true,
  minutes: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
  sets: { orderBy: { position: "asc" }, select: { exerciseId: true, ...SET_FIELDS } },
} as const;

interface SetRow extends SetNumbers {
  exerciseId: string;
}

interface WorkoutRow extends Omit<WorkoutRecord, "date" | "exercises"> {
  date: Date;
  sets: SetRow[];
}

function groupByExercise(rows: readonly SetRow[]): WorkoutExercise[] {
  const setsByExercise = new Map<string, SetNumbers[]>();
  for (const { exerciseId, ...numbers } of rows) {
    const sets = setsByExercise.get(exerciseId) ?? [];
    sets.push(numbers);
    setsByExercise.set(exerciseId, sets);
  }
  return [...setsByExercise].map(([exerciseId, sets]) => ({ exerciseId, sets }));
}

function toWorkoutRecord({ date, sets, ...row }: WorkoutRow): WorkoutRecord {
  return { ...row, date: fromDateColumn(date), exercises: groupByExercise(sets) };
}

/** Rows for every set, numbered through the whole workout so one column keeps both orders. */
function toSetRows(userId: string, exercises: readonly WorkoutExercise[]) {
  return exercises
    .flatMap(({ exerciseId, sets }) => sets.map((numbers) => ({ userId, exerciseId, ...numbers })))
    .map((row, position) => ({ ...row, position }));
}

function inRange({ first, last }: DateRange) {
  return { gte: toDateColumn(first), lte: toDateColumn(last) };
}

export class PrismaWorkoutRepository implements WorkoutRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async list(userId: string, { after, take }: WorkoutListQuery): Promise<WorkoutRecord[]> {
    const day = after ? toDateColumn(after.date) : undefined;
    const rows = await this.prisma.workout.findMany({
      where: {
        userId,
        ...(after && day
          ? { OR: [{ date: { lt: day } }, { date: day, id: { lt: after.id } }] }
          : {}),
      },
      orderBy: [{ date: "desc" }, { id: "desc" }],
      take,
      select: WORKOUT_FIELDS,
    });
    return rows.map(toWorkoutRecord);
  }

  async findById(userId: string, id: string): Promise<WorkoutRecord | null> {
    const row = await this.prisma.workout.findFirst({
      where: { id, userId },
      select: WORKOUT_FIELDS,
    });
    return row ? toWorkoutRecord(row) : null;
  }

  create(userId: string, workout: NewWorkout): Promise<WorkoutRecord> {
    return this.insert(userId, workout);
  }

  async createWithId(
    userId: string,
    id: string,
    workout: NewWorkout,
  ): Promise<WorkoutRecord | undefined> {
    try {
      return await this.insert(userId, workout, id);
    } catch (error) {
      // Set positions are numbered here, so only the workout's ID can clash.
      if (isUniqueConstraintViolation(error)) return undefined;
      throw error;
    }
  }

  async replace(userId: string, id: string, workout: NewWorkout): Promise<WorkoutRecord | null> {
    const { date, exercises, ...fields } = workout;
    const isReplaced = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.workout.updateMany({
        where: { id, userId },
        data: { ...fields, date: toDateColumn(date) },
      });
      if (count === 0) return false;
      await tx.workoutSet.deleteMany({ where: { workoutId: id, userId } });
      await tx.workoutSet.createMany({
        data: toSetRows(userId, exercises).map((row) => ({ ...row, workoutId: id })),
      });
      return true;
    });
    return isReplaced ? this.findById(userId, id) : null;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.workout.deleteMany({ where: { id, userId } });
    return count > 0;
  }

  async listSetsOfExercise(userId: string, exerciseId: string): Promise<DatedSet[]> {
    const rows = await this.prisma.workoutSet.findMany({
      where: { userId, exerciseId },
      orderBy: [{ workout: { date: "asc" } }, { workoutId: "asc" }, { position: "asc" }],
      select: { workoutId: true, ...SET_FIELDS, workout: { select: { date: true } } },
    });
    return rows.map(({ workout, ...row }) => ({ ...row, date: fromDateColumn(workout.date) }));
  }

  async listWorkoutDays(userId: string, range: DateRange): Promise<WorkoutDay[]> {
    const rows = await this.prisma.workout.findMany({
      where: { userId, date: inRange(range) },
      select: { date: true, minutes: true },
    });
    return rows.map((row) => ({ ...row, date: fromDateColumn(row.date) }));
  }

  async listTrainingSets(userId: string, range: DateRange): Promise<TrainingSet[]> {
    const rows = await this.prisma.workoutSet.findMany({
      where: { userId, workout: { date: inRange(range) } },
      select: {
        reps: true,
        weightGrams: true,
        workout: { select: { date: true } },
        exercise: { select: { muscleGroup: true } },
      },
    });
    return rows.map(({ workout, exercise, ...numbers }) => ({
      ...numbers,
      date: fromDateColumn(workout.date),
      muscleGroup: exercise.muscleGroup,
    }));
  }

  private async insert(userId: string, workout: NewWorkout, id?: string): Promise<WorkoutRecord> {
    const { date, exercises, ...fields } = workout;
    // One nested write, so a workout is never saved without its sets.
    const row = await this.prisma.workout.create({
      data: {
        ...fields,
        ...(id === undefined ? {} : { id }),
        userId,
        date: toDateColumn(date),
        sets: { createMany: { data: toSetRows(userId, exercises) } },
      },
      select: WORKOUT_FIELDS,
    });
    return toWorkoutRecord(row);
  }
}
