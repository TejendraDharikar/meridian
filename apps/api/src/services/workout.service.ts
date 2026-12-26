import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import { type CalendarDate, todayInTimeZone } from "../lib/calendar-date.js";
import type { Clock } from "../lib/clock.js";
import { decodeCursor, type Page, toPage } from "../lib/cursor.js";
import type { ExerciseRepository } from "../repositories/exercise.repository.js";
import type { UserRepository } from "../repositories/user.repository.js";
import type {
  NewWorkout,
  WorkoutPosition,
  WorkoutRecord,
  WorkoutRepository,
} from "../repositories/workout.repository.js";
import { createOnce, type CreateResult } from "./create-once.js";
import { requireCalendarDate } from "./date-rules.js";
import { requireSessionUser } from "./session-user.js";
import { requireNonBlank } from "./text-rules.js";
import { assertKnownExercisesOnce, assertSetsMatchKinds } from "./workout-rules.js";

const CURSOR_KEY_COUNT = 2;
const CURSOR_PATH = "/query/cursor";
const NAME_PATH = "/body/name";
const NAME_LABEL = "Name";
const DATE_PATH = "/body/date";

export interface CreateWorkoutInput extends NewWorkout {
  /** A device-made UUID v7, so a retried save is not saved twice (ADR 0025). */
  id?: string | undefined;
}

export interface WorkoutServiceDependencies {
  workouts: WorkoutRepository;
  exercises: ExerciseRepository;
  users: UserRepository;
  clock: Clock;
}

function decodeWorkoutCursor(cursor: string | undefined): WorkoutPosition | undefined {
  if (cursor === undefined) return undefined;
  const [date = "", id = ""] = decodeCursor(cursor, CURSOR_KEY_COUNT);
  return { date: requireCalendarDate(date, CURSOR_PATH), id };
}

/** Blank notes are no notes. */
function normalizeNotes(notes: string | null): string | null {
  const trimmed = notes?.trim() ?? "";
  return trimmed === "" ? null : trimmed;
}

function workoutNotFound(): NotFoundError {
  return new NotFoundError("Workout not found");
}

export class WorkoutService {
  constructor(private readonly deps: WorkoutServiceDependencies) {}

  /** One page of workouts, newest day first. */
  async list(
    userId: string,
    input: { cursor?: string | undefined; limit: number },
  ): Promise<Page<WorkoutRecord>> {
    const rows = await this.deps.workouts.list(userId, {
      after: decodeWorkoutCursor(input.cursor),
      take: input.limit + 1,
    });
    return toPage(rows, input.limit, (workout) => [workout.date, workout.id]);
  }

  /** Saves a workout, once per device-made ID: a retry gets the saved one back. */
  async create(
    userId: string,
    { id, ...input }: CreateWorkoutInput,
  ): Promise<CreateResult<WorkoutRecord>> {
    const { workouts } = this.deps;
    return createOnce(id, {
      findSaved: (savedId) => workouts.findById(userId, savedId),
      create: async () => workouts.create(userId, await this.toValidWorkout(userId, input)),
      createWithId: async (newId) =>
        workouts.createWithId(userId, newId, await this.toValidWorkout(userId, input)),
    });
  }

  async replace(userId: string, id: string, input: NewWorkout): Promise<WorkoutRecord> {
    const replaced = await this.deps.workouts.replace(
      userId,
      id,
      await this.toValidWorkout(userId, input),
    );
    if (!replaced) throw workoutNotFound();
    return replaced;
  }

  async delete(userId: string, id: string): Promise<void> {
    if (!(await this.deps.workouts.delete(userId, id))) throw workoutNotFound();
  }

  private async toValidWorkout(userId: string, input: NewWorkout): Promise<NewWorkout> {
    const date = requireCalendarDate(input.date, DATE_PATH);
    await this.assertNotInFuture(userId, date);
    const name = requireNonBlank(input.name, NAME_PATH, NAME_LABEL);
    const exercises = await this.deps.exercises.list(userId);
    assertKnownExercisesOnce(input.exercises, exercises);
    assertSetsMatchKinds(input.exercises, exercises);
    return { ...input, date, name, notes: normalizeNotes(input.notes) };
  }

  /** A workout records what was done, so it cannot be on a day after the user's today. */
  private async assertNotInFuture(userId: string, date: CalendarDate): Promise<void> {
    const user = await requireSessionUser(this.deps.users, userId);
    if (date > todayInTimeZone(user.timeZone, this.deps.clock.now())) {
      throw new ValidationError("That day has not happened yet", [
        { path: DATE_PATH, message: "Choose today or an earlier day" },
      ]);
    }
  }
}
