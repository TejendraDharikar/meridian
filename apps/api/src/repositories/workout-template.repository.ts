import type { PrismaClient } from "../db/prisma-client.js";
import { isUniqueConstraintViolation } from "../db/prisma-errors.js";
import { ConflictError } from "../errors/app-errors.js";

export interface TemplateExercise {
  exerciseId: string;
  setCount: number;
}

export interface NewWorkoutTemplate {
  name: string;
  /** In order; each exercise appears once. */
  exercises: TemplateExercise[];
}

export interface WorkoutTemplateRecord extends NewWorkoutTemplate {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface WorkoutTemplateRepository {
  /** Sorted by name. */
  list(userId: string): Promise<WorkoutTemplateRecord[]>;
  /** Throws ConflictError when the user already has a template with that name. */
  create(userId: string, template: NewWorkoutTemplate): Promise<WorkoutTemplateRecord>;
  /** Returns null when it does not exist for this user. Throws ConflictError on a duplicate name. */
  replace(
    userId: string,
    id: string,
    template: NewWorkoutTemplate,
  ): Promise<WorkoutTemplateRecord | null>;
  /** Returns false when it does not exist for this user. */
  delete(userId: string, id: string): Promise<boolean>;
}

const TEMPLATE_FIELDS = {
  id: true,
  name: true,
  createdAt: true,
  updatedAt: true,
  exercises: { orderBy: { position: "asc" }, select: { exerciseId: true, setCount: true } },
} as const;

function withPositions(exercises: readonly TemplateExercise[]) {
  return exercises.map(({ exerciseId, setCount }, position) => ({
    exerciseId,
    setCount,
    position,
  }));
}

function rethrowDuplicateName(error: unknown): never {
  if (isUniqueConstraintViolation(error)) {
    throw new ConflictError("You already have a template with this name", { cause: error });
  }
  throw error;
}

export class PrismaWorkoutTemplateRepository implements WorkoutTemplateRepository {
  constructor(private readonly prisma: PrismaClient) {}

  list(userId: string): Promise<WorkoutTemplateRecord[]> {
    return this.prisma.workoutTemplate.findMany({
      where: { userId },
      orderBy: [{ name: "asc" }, { id: "asc" }],
      select: TEMPLATE_FIELDS,
    });
  }

  async create(userId: string, template: NewWorkoutTemplate): Promise<WorkoutTemplateRecord> {
    try {
      return await this.prisma.workoutTemplate.create({
        data: {
          userId,
          name: template.name,
          exercises: { createMany: { data: withPositions(template.exercises) } },
        },
        select: TEMPLATE_FIELDS,
      });
    } catch (error) {
      return rethrowDuplicateName(error);
    }
  }

  async replace(
    userId: string,
    id: string,
    template: NewWorkoutTemplate,
  ): Promise<WorkoutTemplateRecord | null> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const { count } = await tx.workoutTemplate.updateMany({
          where: { id, userId },
          data: { name: template.name },
        });
        if (count === 0) return null;
        await tx.workoutTemplateExercise.deleteMany({ where: { templateId: id } });
        await tx.workoutTemplateExercise.createMany({
          data: withPositions(template.exercises).map((row) => ({ ...row, templateId: id })),
        });
        return tx.workoutTemplate.findFirst({ where: { id, userId }, select: TEMPLATE_FIELDS });
      });
    } catch (error) {
      return rethrowDuplicateName(error);
    }
  }

  async delete(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.workoutTemplate.deleteMany({ where: { id, userId } });
    return count > 0;
  }
}
