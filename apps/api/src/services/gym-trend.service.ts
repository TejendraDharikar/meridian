import { addDays, type CalendarDate, startOfWeek, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import type { MuscleGroup } from "../repositories/exercise.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import type {
  TrainingSet,
  WorkoutDay,
  WorkoutRepository,
} from "../repositories/workout.repository.js";
import { setVolumeGrams } from "./exercise-progress.js";
import { requireSessionUser } from "./session-user.js";

/** Matches the `weeks` default in the contract. */
export const DEFAULT_GYM_TREND_WEEKS = 8;
const DAYS_PER_WEEK = 7;

export interface GymWeek {
  weekStart: CalendarDate;
  workouts: number;
  minutes: number;
  sets: number;
  volumeGrams: number;
}

export interface GymTrend {
  /** Oldest first, empty weeks included. */
  weeks: GymWeek[];
  /** Most sets first; groups that were not trained are left out. */
  muscleGroups: { muscleGroup: MuscleGroup; sets: number }[];
}

export interface GymTrendServiceDependencies {
  workouts: WorkoutRepository;
  users: UserRepository;
  clock: Clock;
}

function emptyWeek(weekStart: CalendarDate): GymWeek {
  return { weekStart, workouts: 0, minutes: 0, sets: 0, volumeGrams: 0 };
}

function buildWeeks(
  weekStarts: readonly CalendarDate[],
  days: readonly WorkoutDay[],
  sets: readonly TrainingSet[],
): GymWeek[] {
  const weeks = new Map(weekStarts.map((weekStart) => [weekStart, emptyWeek(weekStart)]));
  for (const day of days) {
    const week = weeks.get(startOfWeek(day.date));
    if (!week) continue;
    week.workouts += 1;
    week.minutes += day.minutes;
  }
  for (const set of sets) {
    const week = weeks.get(startOfWeek(set.date));
    if (!week) continue;
    week.sets += 1;
    week.volumeGrams += setVolumeGrams(set);
  }
  return [...weeks.values()];
}

function countByMuscleGroup(sets: readonly TrainingSet[]): GymTrend["muscleGroups"] {
  const counts = new Map<MuscleGroup, number>();
  for (const { muscleGroup } of sets) counts.set(muscleGroup, (counts.get(muscleGroup) ?? 0) + 1);
  return [...counts]
    .map(([muscleGroup, count]) => ({ muscleGroup, sets: count }))
    .sort((a, b) => b.sets - a.sets || a.muscleGroup.localeCompare(b.muscleGroup));
}

export class GymTrendService {
  constructor(private readonly deps: GymTrendServiceDependencies) {}

  /** Training in each of the last `weekCount` weeks (Monday to Sunday), this week included. */
  async getTrend(userId: string, weekCount: number): Promise<GymTrend> {
    const user = await requireSessionUser(this.deps.users, userId);
    const thisWeek = startOfWeek(todayInTimeZone(user.timeZone, this.deps.clock.now()));
    const weekStarts = Array.from({ length: weekCount }, (_, index) =>
      addDays(thisWeek, (index - weekCount + 1) * DAYS_PER_WEEK),
    );
    const range = {
      first: weekStarts[0] ?? thisWeek,
      last: addDays(thisWeek, DAYS_PER_WEEK - 1),
    };
    const [days, sets] = await Promise.all([
      this.deps.workouts.listWorkoutDays(userId, range),
      this.deps.workouts.listTrainingSets(userId, range),
    ]);
    return { weeks: buildWeeks(weekStarts, days, sets), muscleGroups: countByMuscleGroup(sets) };
  }
}
