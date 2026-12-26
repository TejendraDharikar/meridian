import { ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, type DateRange, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { toSafeAmount } from "../lib/money-amount.js";
import type {
  DoneActivityDay,
  InsightsRepository,
  MetricValues,
} from "../repositories/insights.repository.js";
import type { DailyTotal, TransactionRepository } from "../repositories/transaction.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import type {
  TrainingSet,
  WorkoutDay,
  WorkoutRepository,
} from "../repositories/workout.repository.js";
import { requireCalendarDate } from "./date-rules.js";
import { setVolumeGrams } from "./exercise-progress.js";
import {
  bucketStartOf,
  bucketStarts,
  comparisonRange,
  type InsightPeriod,
  periodRange,
} from "./insight-period.js";
import { requireSessionUser } from "./session-user.js";

const DATE_PATH = "/query/date";

export interface InsightTotals {
  activitiesDone: number;
  activityMinutes: number;
  workouts: number;
  workoutMinutes: number;
  volumeGrams: number;
  incomeMinor: number;
  expenseMinor: number;
}

export interface MetricInsight extends Omit<MetricValues, "entries"> {
  average: number | null;
  previousAverage: number | null;
  daysLogged: number;
  /** The average per bar, null where nothing was logged. */
  buckets: (number | null)[];
}

export interface Insights {
  period: InsightPeriod;
  range: DateRange;
  comparedWith: DateRange;
  isRunning: boolean;
  currency: string;
  buckets: { start: CalendarDate; totals: InsightTotals }[];
  totals: InsightTotals;
  previousTotals: InsightTotals;
  metrics: MetricInsight[];
}

export interface InsightsServiceDependencies {
  insights: InsightsRepository;
  transactions: TransactionRepository;
  workouts: WorkoutRepository;
  users: UserRepository;
  clock: Clock;
}

/** Everything that happened in a range, one row per day or set. */
interface PeriodData {
  activities: DoneActivityDay[];
  workouts: WorkoutDay[];
  sets: TrainingSet[];
  money: DailyTotal[];
  metrics: MetricValues[];
}

function sum<Row>(rows: readonly Row[], valueOf: (row: Row) => number): number {
  return rows.reduce((total, row) => total + valueOf(row), 0);
}

/** Adds in bigint, so the total is exact before it becomes a JSON number. */
function sumMoney(rows: readonly DailyTotal[], type: DailyTotal["type"]): number {
  return toSafeAmount(
    rows.filter((row) => row.type === type).reduce((total, row) => total + row.amountMinor, 0n),
  );
}

/** Adds up the rows whose day passes `includes`: all of them, or one bar's. */
function totalsOf(data: PeriodData, includes: (date: CalendarDate) => boolean): InsightTotals {
  const isIncluded = (row: { date: CalendarDate }) => includes(row.date);
  const activities = data.activities.filter(isIncluded);
  const workouts = data.workouts.filter(isIncluded);
  const money = data.money.filter(isIncluded);
  return {
    activitiesDone: sum(activities, (day) => day.count),
    activityMinutes: sum(activities, (day) => day.minutes),
    workouts: workouts.length,
    workoutMinutes: sum(workouts, (workout) => workout.minutes),
    volumeGrams: sum(data.sets.filter(isIncluded), setVolumeGrams),
    incomeMinor: sumMoney(money, "INCOME"),
    expenseMinor: sumMoney(money, "EXPENSE"),
  };
}

function averageOf(entries: MetricValues["entries"]): number | null {
  return entries.length === 0 ? null : sum(entries, (entry) => entry.value) / entries.length;
}

function isWithin(date: CalendarDate, { first, last }: DateRange): boolean {
  return date >= first && date <= last;
}

export class InsightsService {
  constructor(private readonly deps: InsightsServiceDependencies) {}

  /** One week, month or year across the whole app, next to the period before it. */
  async getInsights(
    userId: string,
    period: InsightPeriod,
    requestedDate: CalendarDate,
  ): Promise<Insights> {
    const date = requireCalendarDate(requestedDate, DATE_PATH);
    const user = await requireSessionUser(this.deps.users, userId);
    const today = todayInTimeZone(user.timeZone, this.deps.clock.now());
    const range = periodRange(period, date);
    if (range.first > today) {
      throw new ValidationError("That period has not started yet", [
        { path: DATE_PATH, message: "Choose today or an earlier day" },
      ]);
    }

    const isRunning = today < range.last;
    const comparedWith = comparisonRange(period, range, today);
    // Entries dated ahead, such as next week's rent, are not part of what has happened yet.
    const counted = { first: range.first, last: isRunning ? today : range.last };
    const [current, previous] = await Promise.all([
      this.load(userId, counted, user.currency),
      this.load(userId, comparedWith, user.currency),
    ]);
    const starts = bucketStarts(period, range);
    const isInBucket = (start: CalendarDate) => (day: CalendarDate) =>
      bucketStartOf(period, day) === start;

    return {
      period,
      range,
      comparedWith,
      isRunning,
      currency: user.currency,
      buckets: starts.map((start) => ({ start, totals: totalsOf(current, isInBucket(start)) })),
      totals: totalsOf(current, (day) => isWithin(day, counted)),
      previousTotals: totalsOf(previous, (day) => isWithin(day, comparedWith)),
      metrics: compareMetrics(current.metrics, previous.metrics, starts, isInBucket),
    };
  }

  private async load(userId: string, range: DateRange, currency: string): Promise<PeriodData> {
    const { insights, transactions, workouts } = this.deps;
    const [activities, workoutDays, sets, money, metrics] = await Promise.all([
      insights.listDoneActivityDays(userId, range),
      workouts.listWorkoutDays(userId, range),
      workouts.listTrainingSets(userId, range),
      transactions.dailyTotals(userId, range, currency),
      insights.listMetricValues(userId, range),
    ]);
    return { activities, workouts: workoutDays, sets, money, metrics };
  }
}

/** Joins each metric's values in both periods; one logged in only one of them still counts. */
function compareMetrics(
  current: readonly MetricValues[],
  previous: readonly MetricValues[],
  starts: readonly CalendarDate[],
  isInBucket: (start: CalendarDate) => (day: CalendarDate) => boolean,
): MetricInsight[] {
  const currentIds = new Set(current.map((metric) => metric.metricId));
  const onlyBefore = previous
    .filter((metric) => !currentIds.has(metric.metricId))
    .map((metric) => ({ ...metric, entries: [] }));
  const previousById = new Map(previous.map((metric) => [metric.metricId, metric.entries]));
  return [...current, ...onlyBefore]
    .sort((a, b) => a.name.localeCompare(b.name))
    .map(({ entries, ...metric }) => ({
      ...metric,
      average: averageOf(entries),
      previousAverage: averageOf(previousById.get(metric.metricId) ?? []),
      daysLogged: entries.length,
      buckets: starts.map((start) => {
        const isIncluded = isInBucket(start);
        return averageOf(entries.filter((entry) => isIncluded(entry.date)));
      }),
    }));
}
