import type {
  ActivityExportRow,
  ExportRepository,
  MetricEntryExportRow,
  PlanExportRow,
  ProjectExportRow,
  TransactionExportRow,
  WorkoutSetExportRow,
} from "../../../src/repositories/export.repository.js";

interface UserRows {
  activities: ActivityExportRow[];
  transactions: TransactionExportRow[];
  plans: PlanExportRow[];
  projects: ProjectExportRow[];
  metricEntries: MetricEntryExportRow[];
  workoutSets: WorkoutSetExportRow[];
}

function emptyRows(): UserRows {
  return {
    activities: [],
    transactions: [],
    plans: [],
    projects: [],
    metricEntries: [],
    workoutSets: [],
  };
}

/** Rows set directly per user; the Prisma version is covered by the integration tests. */
export class InMemoryExportRepository implements ExportRepository {
  private readonly rowsByUser = new Map<string, UserRows>();

  set(userId: string, rows: Partial<UserRows>): void {
    this.rowsByUser.set(userId, { ...emptyRows(), ...rows });
  }

  private rowsOf(userId: string): UserRows {
    return this.rowsByUser.get(userId) ?? emptyRows();
  }

  listActivities(userId: string) {
    return Promise.resolve(this.rowsOf(userId).activities);
  }

  listTransactions(userId: string) {
    return Promise.resolve(this.rowsOf(userId).transactions);
  }

  listPlans(userId: string) {
    return Promise.resolve(this.rowsOf(userId).plans);
  }

  listProjects(userId: string) {
    return Promise.resolve(this.rowsOf(userId).projects);
  }

  listMetricEntries(userId: string) {
    return Promise.resolve(this.rowsOf(userId).metricEntries);
  }

  listWorkoutSets(userId: string) {
    return Promise.resolve(this.rowsOf(userId).workoutSets);
  }
}
