import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, toDateColumn, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import type { CategoryRepository } from "../repositories/category.repository.js";
import type {
  RoutineChanges,
  RoutineRecord,
  RoutineRepository,
} from "../repositories/routine.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import { assertCategoryOfKind } from "./category-rules.js";
import { requireCalendarDate } from "./date-rules.js";
import { requireSessionUser } from "./session-user.js";
import { requireNonBlank } from "./text-rules.js";

const TITLE_PATH = "/body/title";
const TITLE_LABEL = "Title";
const DEFAULT_MINUTES = 0;
const SUNDAY_FROM_GET_DAY = 0;
const ISO_SUNDAY = 7;

export interface CreateRoutineInput {
  title: string;
  categoryId?: string | undefined;
  minutes?: number | undefined;
  weekdays: number[];
}

export interface UpdateRoutineInput {
  title?: string | undefined;
  /** Null removes it; undefined leaves it unchanged. */
  categoryId?: string | null | undefined;
  minutes?: number | undefined;
  weekdays?: number[] | undefined;
}

export interface RoutineServiceDependencies {
  routines: RoutineRepository;
  categories: CategoryRepository;
  users: UserRepository;
  clock: Clock;
}

/** The ISO day of the week of a calendar day: 1 = Monday to 7 = Sunday. */
export function isoWeekday(date: CalendarDate): number {
  const day = toDateColumn(date).getUTCDay();
  return day === SUNDAY_FROM_GET_DAY ? ISO_SUNDAY : day;
}

/** Ascending and without repeats; the contract has already checked each is 1 to 7. */
function normalizeWeekdays(weekdays: readonly number[]): number[] {
  return [...new Set(weekdays)].sort((a, b) => a - b);
}

function routineNotFound(): NotFoundError {
  return new NotFoundError("Routine not found");
}

/**
 * Activities that come back on chosen days of the week (ADR 0023). They are added when the web app
 * applies routines to a day, today or later; past days are never filled in, since a day's plan is
 * made on or before the day.
 */
export class RoutineService {
  constructor(private readonly deps: RoutineServiceDependencies) {}

  list(userId: string): Promise<RoutineRecord[]> {
    return this.deps.routines.list(userId);
  }

  async create(userId: string, input: CreateRoutineInput): Promise<RoutineRecord> {
    const title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    if (input.categoryId !== undefined) {
      await assertCategoryOfKind(this.deps.categories, userId, input.categoryId, "ACTIVITY");
    }
    return this.deps.routines.create(userId, {
      title,
      categoryId: input.categoryId ?? null,
      minutes: input.minutes ?? DEFAULT_MINUTES,
      weekdays: normalizeWeekdays(input.weekdays),
    });
  }

  /** Changes what the routine adds from now on; activities already added stay as they are. */
  async update(userId: string, id: string, input: UpdateRoutineInput): Promise<RoutineRecord> {
    if (typeof input.categoryId === "string") {
      await assertCategoryOfKind(this.deps.categories, userId, input.categoryId, "ACTIVITY");
    }
    const changes: RoutineChanges = {};
    if (input.title !== undefined) {
      changes.title = requireNonBlank(input.title, TITLE_PATH, TITLE_LABEL);
    }
    if (input.categoryId !== undefined) changes.categoryId = input.categoryId;
    if (input.minutes !== undefined) changes.minutes = input.minutes;
    if (input.weekdays !== undefined) changes.weekdays = normalizeWeekdays(input.weekdays);
    return this.save(userId, id, changes);
  }

  async delete(userId: string, id: string): Promise<void> {
    if (!(await this.deps.routines.delete(userId, id))) throw routineNotFound();
  }

  pause(userId: string, id: string): Promise<RoutineRecord> {
    return this.save(userId, id, { pausedAt: this.deps.clock.now() });
  }

  resume(userId: string, id: string): Promise<RoutineRecord> {
    return this.save(userId, id, { pausedAt: null });
  }

  /** Adds each active routine due on the day. The day must be today or later. */
  async applyToDay(userId: string, date: CalendarDate): Promise<number> {
    const day = requireCalendarDate(date, "/body/date");
    const user = await requireSessionUser(this.deps.users, userId);
    if (day < todayInTimeZone(user.timeZone, this.deps.clock.now())) {
      throw new ValidationError("Routines are not added to past days", [
        { path: "/body/date", message: "must be today or later" },
      ]);
    }
    const routines = await this.deps.routines.listActiveOn(userId, isoWeekday(day));
    let added = 0;
    for (const routine of routines) {
      if (await this.deps.routines.applyToDay(userId, routine, day)) added++;
    }
    return added;
  }

  private async save(userId: string, id: string, changes: RoutineChanges): Promise<RoutineRecord> {
    const updated = await this.deps.routines.update(userId, id, changes);
    if (!updated) throw routineNotFound();
    return updated;
  }
}
