import type { PrismaClient } from "../db/prisma-client.js";
import { type CalendarDate, fromDateColumn } from "../lib/calendar-date.js";
import type { ProjectStatus } from "../services/project-board.js";

export interface ActivityExportRow {
  date: CalendarDate;
  title: string;
  category: string | null;
  minutes: number;
  isDone: boolean;
  doneAt: Date | null;
}

export interface TransactionExportRow {
  date: CalendarDate;
  type: "EXPENSE" | "INCOME";
  amountMinor: bigint;
  currency: string;
  category: string | null;
  note: string | null;
}

export interface PlanExportRow {
  title: string;
  description: string | null;
  startDate: CalendarDate;
  endDate: CalendarDate;
  completedAt: Date | null;
}

export interface ProjectExportRow {
  status: ProjectStatus;
  position: number;
  title: string;
  description: string | null;
}

export interface MetricEntryExportRow {
  metric: string;
  unit: string | null;
  date: CalendarDate;
  value: number;
}

export interface WorkoutSetExportRow {
  date: CalendarDate;
  workout: string;
  workoutMinutes: number;
  exercise: string;
  /** 1 for the exercise's first set in the workout. */
  setNumber: number;
  reps: number | null;
  weightGrams: number | null;
  durationSeconds: number | null;
  distanceMeters: number | null;
}

/**
 * Every row of one kind for one user, in a stable order, for CSV export. Unpaged: one person's data
 * fits comfortably in memory.
 */
export interface ExportRepository {
  listActivities(userId: string): Promise<ActivityExportRow[]>;
  /** Leaves out soft-deleted transactions. */
  listTransactions(userId: string): Promise<TransactionExportRow[]>;
  listPlans(userId: string): Promise<PlanExportRow[]>;
  listProjects(userId: string): Promise<ProjectExportRow[]>;
  listMetricEntries(userId: string): Promise<MetricEntryExportRow[]>;
  listWorkoutSets(userId: string): Promise<WorkoutSetExportRow[]>;
}

const CATEGORY_NAME = { category: { select: { name: true } } } as const;

export class PrismaExportRepository implements ExportRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listActivities(userId: string): Promise<ActivityExportRow[]> {
    const rows = await this.prisma.activity.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: {
        date: true,
        title: true,
        minutes: true,
        isDone: true,
        doneAt: true,
        ...CATEGORY_NAME,
      },
    });
    return rows.map(({ date, category, ...row }) => ({
      ...row,
      date: fromDateColumn(date),
      category: category?.name ?? null,
    }));
  }

  async listTransactions(userId: string): Promise<TransactionExportRow[]> {
    const rows = await this.prisma.transaction.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      select: {
        date: true,
        type: true,
        amountMinor: true,
        currency: true,
        note: true,
        ...CATEGORY_NAME,
      },
    });
    return rows.map(({ date, category, ...row }) => ({
      ...row,
      date: fromDateColumn(date),
      category: category?.name ?? null,
    }));
  }

  async listPlans(userId: string): Promise<PlanExportRow[]> {
    const rows = await this.prisma.plan.findMany({
      where: { userId },
      orderBy: [{ startDate: "asc" }, { id: "asc" }],
      select: { title: true, description: true, startDate: true, endDate: true, completedAt: true },
    });
    return rows.map(({ startDate, endDate, ...row }) => ({
      ...row,
      startDate: fromDateColumn(startDate),
      endDate: fromDateColumn(endDate),
    }));
  }

  listProjects(userId: string): Promise<ProjectExportRow[]> {
    return this.prisma.project.findMany({
      where: { userId },
      orderBy: [{ status: "asc" }, { position: "asc" }, { id: "asc" }],
      select: { status: true, position: true, title: true, description: true },
    });
  }

  async listMetricEntries(userId: string): Promise<MetricEntryExportRow[]> {
    const rows = await this.prisma.metricEntry.findMany({
      where: { userId },
      orderBy: [{ metric: { name: "asc" } }, { date: "asc" }],
      select: { date: true, value: true, metric: { select: { name: true, unit: true } } },
    });
    return rows.map(({ date, value, metric }) => ({
      metric: metric.name,
      unit: metric.unit,
      date: fromDateColumn(date),
      value,
    }));
  }

  async listWorkoutSets(userId: string): Promise<WorkoutSetExportRow[]> {
    const workouts = await this.prisma.workout.findMany({
      where: { userId },
      orderBy: [{ date: "asc" }, { id: "asc" }],
      select: {
        date: true,
        name: true,
        minutes: true,
        sets: {
          orderBy: { position: "asc" },
          select: {
            reps: true,
            weightGrams: true,
            durationSeconds: true,
            distanceMeters: true,
            exercise: { select: { name: true } },
          },
        },
      },
    });
    return workouts.flatMap(({ date, name, minutes, sets }) =>
      sets.map(({ exercise, ...numbers }, index) => ({
        date: fromDateColumn(date),
        workout: name,
        workoutMinutes: minutes,
        exercise: exercise.name,
        setNumber: sets.slice(0, index + 1).filter((set) => set.exercise.name === exercise.name)
          .length,
        ...numbers,
      })),
    );
  }
}
