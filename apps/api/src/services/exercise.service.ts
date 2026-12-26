import { NotFoundError, ValidationError } from "../errors/app-errors.js";
import type {
  ExerciseChanges,
  ExerciseRecord,
  ExerciseRepository,
  NewExercise,
} from "../repositories/exercise.repository.js";
import type { WorkoutRepository } from "../repositories/workout.repository.js";
import { DEFAULT_EXERCISES } from "./default-exercises.js";
import { buildExerciseProgress, type ExerciseProgress } from "./exercise-progress.js";
import { requireNonBlank } from "./text-rules.js";

const NAME_PATH = "/body/name";
const NAME_LABEL = "Name";
const REPS_PATH = "/body/targetReps";

export interface UpdateExerciseInput {
  name?: string | undefined;
  muscleGroup?: ExerciseRecord["muscleGroup"] | undefined;
  /** Null clears a target; left out keeps it. */
  targetSets?: number | null | undefined;
  targetReps?: number | null | undefined;
  targetSeconds?: number | null | undefined;
}

function exerciseNotFound(): NotFoundError {
  return new NotFoundError("Exercise not found");
}

/** Cardio is planned by time alone, because its sets have no reps (ADR 0039). */
function assertRepsFitKind(
  kind: ExerciseRecord["kind"],
  targetReps: number | null | undefined,
): void {
  if (kind !== "CARDIO" || !targetReps) return;
  throw new ValidationError("Check the planned sets", [
    { path: REPS_PATH, message: "Not used by this kind of exercise" },
  ]);
}

export class ExerciseService {
  constructor(
    private readonly exercises: ExerciseRepository,
    private readonly workouts: WorkoutRepository,
  ) {}

  list(userId: string): Promise<ExerciseRecord[]> {
    return this.exercises.list(userId);
  }

  async create(userId: string, input: NewExercise): Promise<ExerciseRecord> {
    assertRepsFitKind(input.kind, input.targetReps);
    return this.exercises.create(userId, {
      ...input,
      name: requireNonBlank(input.name, NAME_PATH, NAME_LABEL),
    });
  }

  /** The starter list for a new account. */
  createDefaults(userId: string): Promise<void> {
    return this.exercises.createMissing(userId, DEFAULT_EXERCISES);
  }

  async update(userId: string, id: string, input: UpdateExerciseInput): Promise<ExerciseRecord> {
    const existing = await this.exercises.findById(userId, id);
    if (!existing) throw exerciseNotFound();
    assertRepsFitKind(existing.kind, input.targetReps);
    const changes: ExerciseChanges = {};
    if (input.name !== undefined) changes.name = requireNonBlank(input.name, NAME_PATH, NAME_LABEL);
    if (input.muscleGroup !== undefined) changes.muscleGroup = input.muscleGroup;
    if (input.targetSets !== undefined) changes.targetSets = input.targetSets;
    if (input.targetReps !== undefined) changes.targetReps = input.targetReps;
    if (input.targetSeconds !== undefined) changes.targetSeconds = input.targetSeconds;
    const updated = await this.exercises.update(userId, id, changes);
    if (!updated) throw exerciseNotFound();
    return updated;
  }

  /** Refused with a 409 while workouts use it, so history is never lost by accident. */
  async delete(userId: string, id: string): Promise<void> {
    if (!(await this.exercises.delete(userId, id))) throw exerciseNotFound();
  }

  /** What was done last time, the records and the recent trend. */
  async getProgress(userId: string, id: string): Promise<ExerciseProgress> {
    if (!(await this.exercises.findById(userId, id))) throw exerciseNotFound();
    return buildExerciseProgress(id, await this.workouts.listSetsOfExercise(userId, id));
  }
}
