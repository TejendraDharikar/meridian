import { type CalendarDate, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { type CsvCell, toCsv } from "../lib/csv.js";
import { formatMinorUnits } from "../lib/minor-units.js";
import type { BodyProfileRepository } from "../repositories/body-profile.repository.js";
import type { ExportRepository } from "../repositories/export.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { derivePlanStatus } from "./plan-status.js";
import { requireSessionUser } from "./session-user.js";

export const EXPORT_DATASETS = [
  "activities",
  "transactions",
  "plans",
  "projects",
  "metric-entries",
  "workouts",
  "body-profile",
] as const;
export type ExportDataset = (typeof EXPORT_DATASETS)[number];

export interface ExportFile {
  fileName: string;
  csv: string;
}

interface Table {
  header: readonly string[];
  rows: CsvCell[][];
}

export interface ExportServiceDependencies {
  exports: ExportRepository;
  bodyProfiles: BodyProfileRepository;
  users: UserRepository;
  clock: Clock;
}

const GRAMS_PER_KILOGRAM = 1000;
const MILLIMETERS_PER_CENTIMETER = 10;
const YES = "yes";
const NO = "no";

function timestamp(value: Date | null): string | null {
  return value ? value.toISOString() : null;
}

export class ExportService {
  constructor(private readonly deps: ExportServiceDependencies) {}

  /** One dataset of the user's own data as a CSV file, named with the user's today. */
  async export(userId: string, dataset: ExportDataset): Promise<ExportFile> {
    const user = await requireSessionUser(this.deps.users, userId);
    const today = todayInTimeZone(user.timeZone, this.deps.clock.now());
    const { header, rows } = await this.buildTable(userId, dataset, today);
    return { fileName: `meridian-${dataset}-${today}.csv`, csv: toCsv(header, rows) };
  }

  private buildTable(userId: string, dataset: ExportDataset, today: CalendarDate): Promise<Table> {
    switch (dataset) {
      case "activities":
        return this.activities(userId);
      case "transactions":
        return this.transactions(userId);
      case "plans":
        return this.plans(userId, today);
      case "projects":
        return this.projects(userId);
      case "metric-entries":
        return this.metricEntries(userId);
      case "workouts":
        return this.workouts(userId);
      case "body-profile":
        return this.bodyProfile(userId);
    }
  }

  private async activities(userId: string): Promise<Table> {
    const rows = await this.deps.exports.listActivities(userId);
    return {
      header: ["date", "title", "category", "minutes", "done", "done_at"],
      rows: rows.map((row) => [
        row.date,
        row.title,
        row.category,
        row.minutes,
        row.isDone ? YES : NO,
        timestamp(row.doneAt),
      ]),
    };
  }

  private async transactions(userId: string): Promise<Table> {
    const rows = await this.deps.exports.listTransactions(userId);
    return {
      header: ["date", "type", "amount", "currency", "category", "note"],
      rows: rows.map((row) => [
        row.date,
        row.type.toLowerCase(),
        // A plain decimal string the spreadsheet reads as a number; never negative, so no guard trips.
        formatMinorUnits(row.amountMinor, row.currency),
        row.currency,
        row.category,
        row.note,
      ]),
    };
  }

  /** Status is as of the user's today, matching what the Plans screen shows. */
  private async plans(userId: string, today: CalendarDate): Promise<Table> {
    const rows = await this.deps.exports.listPlans(userId);
    return {
      header: ["title", "start_date", "end_date", "status", "completed_at", "description"],
      rows: rows.map((row) => [
        row.title,
        row.startDate,
        row.endDate,
        derivePlanStatus(row, today).toLowerCase(),
        timestamp(row.completedAt),
        row.description,
      ]),
    };
  }

  private async projects(userId: string): Promise<Table> {
    const rows = await this.deps.exports.listProjects(userId);
    return {
      header: ["status", "position", "title", "description"],
      rows: rows.map((row) => [row.status.toLowerCase(), row.position, row.title, row.description]),
    };
  }

  private async metricEntries(userId: string): Promise<Table> {
    const rows = await this.deps.exports.listMetricEntries(userId);
    return {
      header: ["metric", "unit", "date", "value"],
      rows: rows.map((row) => [row.metric, row.unit, row.date, row.value]),
    };
  }

  /** One row, or none when the profile was never filled in. */
  private async bodyProfile(userId: string): Promise<Table> {
    const profile = await this.deps.bodyProfiles.find(userId);
    return {
      header: ["height_cm", "birth_date", "sex", "activity_level", "goal_weight_kg"],
      rows: profile
        ? [
            [
              profile.heightMillimeters && profile.heightMillimeters / MILLIMETERS_PER_CENTIMETER,
              profile.birthDate,
              profile.sex?.toLowerCase() ?? null,
              profile.activityLevel?.toLowerCase() ?? null,
              profile.goalWeightGrams && profile.goalWeightGrams / GRAMS_PER_KILOGRAM,
            ],
          ]
        : [],
    };
  }

  /** One row per set, so a spreadsheet can total and chart them. */
  private async workouts(userId: string): Promise<Table> {
    const rows = await this.deps.exports.listWorkoutSets(userId);
    return {
      header: [
        "date",
        "workout",
        "workout_minutes",
        "exercise",
        "set",
        "reps",
        "weight_kg",
        "seconds",
        "meters",
      ],
      rows: rows.map((row) => [
        row.date,
        row.workout,
        row.workoutMinutes,
        row.exercise,
        row.setNumber,
        row.reps,
        row.weightGrams === null ? null : row.weightGrams / GRAMS_PER_KILOGRAM,
        row.durationSeconds,
        row.distanceMeters,
      ]),
    };
  }
}
