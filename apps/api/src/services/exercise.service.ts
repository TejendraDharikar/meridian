import { NotFoundError } from "../errors/app-errors.js";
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

export interface UpdateExerciseInput {
  name?: string | undefined;
  muscleGroup?: ExerciseRecord["muscleGroup"] | undefined;
}

function exerciseNotFound(): NotFoundError {
  return new NotFoundError("Exercise not found");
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
    const changes: ExerciseChanges = {};
    if (input.name !== undefined) changes.name = requireNonBlank(input.name, NAME_PATH, NAME_LABEL);
    if (input.muscleGroup !== undefined) changes.muscleGroup = input.muscleGroup;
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
