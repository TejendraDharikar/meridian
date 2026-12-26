import type { PrismaClient } from "../db/prisma-client.js";
import { isForeignKeyViolation, isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { ConflictError } from "../errors/app-errors.js";
import type { ExerciseKind, MuscleGroup } from "../generated/prisma/enums.js";

export type { ExerciseKind, MuscleGroup } from "../generated/prisma/enums.js";

export interface ExerciseRecord {
  id: string;
  name: string;
  kind: ExerciseKind;
  muscleGroup: MuscleGroup;
  /** What is usually done; null when not planned. */
  targetSets: number | null;
  targetReps: number | null;
  targetSeconds: number | null;
  createdAt: Date;
  updatedAt: Date;
}

type ExerciseTargets = Pick<ExerciseRecord, "targetSets" | "targetReps" | "targetSeconds">;
/** Targets left out are not planned. */
export type NewExercise = Pick<ExerciseRecord, "name" | "kind" | "muscleGroup"> & {
  [Field in keyof ExerciseTargets]?: ExerciseTargets[Field] | undefined;
};
export type ExerciseChanges = Partial<
  Pick<ExerciseRecord, "name" | "muscleGroup"> & ExerciseTargets
>;

export interface ExerciseRepository {
  /** Sorted by name. */
  list(userId: string): Promise<ExerciseRecord[]>;
  findById(userId: string, id: string): Promise<ExerciseRecord | null>;
  /** Throws ConflictError when the user already has an exercise with that name. */
  create(userId: string, exercise: NewExercise): Promise<ExerciseRecord>;
  /** Adds the ones whose name the user does not have yet. */
  createMissing(userId: string, exercises: readonly NewExercise[]): Promise<void>;
  /** Returns null when it does not exist for this user. Throws ConflictError on a duplicate name. */
  update(userId: string, id: string, changes: ExerciseChanges): Promise<ExerciseRecord | null>;
  /**
   * Returns false when it does not exist for this user. Throws ConflictError when workouts use it.
   */
  delete(userId: string, id: string): Promise<boolean>;
}

const EXERCISE_FIELDS = {
  id: true,
  name: true,
  kind: true,
  muscleGroup: true,
  targetSets: true,
  targetReps: true,
  targetSeconds: true,
  createdAt: true,
  updatedAt: true,
} as const;

function rethrowDuplicateName(error: unknown): never {
  if (isUniqueConstraintViolation(error)) {
    throw new ConflictError("You already have an exercise with this name", { cause: error });
  }
  throw error;
}

export class PrismaExerciseRepository implements ExerciseRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string): Promise<ExerciseRecord[]> {
    return this.prisma.exercise.findMany({
      where: { userId },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: EXERCISE_FIELDS,
    });
  }

  findById(userId: string, id: string): Promise<ExerciseRecord | null> {
    return this.prisma.exercise.findFirst({ where: { id, userId }, select: EXERCISE_FIELDS });
  }

  async create(userId: string, exercise: NewExercise): Promise<ExerciseRecord> {
    try {
      return await this.prisma.exercise.create({
        data: { ...exercise, userId },
        select: EXERCISE_FIELDS,
      });
    } catch (error) {
      return rethrowDuplicateName(error);
    }
  }

  async createMissing(userId: string, exercises: readonly NewExercise[]): Promise<void> {
    await this.prisma.exercise.createMany({
      data: exercises.map((exercise) => ({ ...exercise, userId })),
      skipDuplicates: true,
    });
  }

  async update(
    userId: string,
    id: string,
    changes: ExerciseChanges,
  ): Promise<ExerciseRecord | null> {
    try {
      const { count } = await this.prisma.exercise.updateMany({
        where: { id, userId },
        data: changes,
      });
      return count === 0 ? null : await this.findById(userId, id);
    } catch (error) {
      return rethrowDuplicateName(error);
    }
  }

  async delete(userId: string, id: string): Promise<boolean> {
    try {
      const { count } = await this.prisma.exercise.deleteMany({ where: { id, userId } });
      return count > 0;
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error;
      throw new ConflictError("Workouts use this exercise, so it cannot be deleted", {
        cause: error,
      });
    }
  }
}
