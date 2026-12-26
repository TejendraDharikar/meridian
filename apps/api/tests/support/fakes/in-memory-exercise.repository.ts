import { randomUUID } from "node:crypto";
import { ConflictError } from "../../../src/errors/app-errors.js";
import type {
  ExerciseChanges,
  ExerciseRecord,
  ExerciseRepository,
  NewExercise,
} from "../../../src/repositories/exercise.repository.js";

interface Owned {
  userId: string;
  record: ExerciseRecord;
}

export class InMemoryExerciseRepository implements ExerciseRepository {
  private readonly rows = new Map<string, Owned>();
  /** Set by a test to act like the database's foreign key from workout sets. */
  isUsed: (exerciseId: string) => boolean = () => false;

  list(userId: string): Promise<ExerciseRecord[]> {
    return Promise.resolve(this.ownedBy(userId).sort((a, b) => a.name.localeCompare(b.name)));
  }

  findById(userId: string, id: string): Promise<ExerciseRecord | null> {
    return Promise.resolve(this.ownedBy(userId).find((row) => row.id === id) ?? null);
  }

  create(userId: string, exercise: NewExercise): Promise<ExerciseRecord> {
    if (this.hasName(userId, exercise.name)) {
      return Promise.reject(new ConflictError("duplicate exercise"));
    }
    const now = new Date();
    const record: ExerciseRecord = {
      ...exercise,
      id: randomUUID(),
      targetSets: exercise.targetSets ?? null,
      targetReps: exercise.targetReps ?? null,
      targetSeconds: exercise.targetSeconds ?? null,
      createdAt: now,
      updatedAt: now,
    };
    this.rows.set(record.id, { userId, record });
    return Promise.resolve(record);
  }

  async createMissing(userId: string, exercises: readonly NewExercise[]): Promise<void> {
    for (const exercise of exercises) {
      if (!this.hasName(userId, exercise.name)) await this.create(userId, exercise);
    }
  }

  async update(
    userId: string,
    id: string,
    changes: ExerciseChanges,
  ): Promise<ExerciseRecord | null> {
    const existing = await this.findById(userId, id);
    if (!existing) return null;
    if (changes.name !== undefined && this.hasName(userId, changes.name, id)) {
      throw new ConflictError("duplicate exercise");
    }
    const record = { ...existing, ...changes };
    this.rows.set(id, { userId, record });
    return record;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    if (!(await this.findById(userId, id))) return false;
    if (this.isUsed(id)) throw new ConflictError("exercise in use");
    return this.rows.delete(id);
  }

  private ownedBy(userId: string): ExerciseRecord[] {
    return [...this.rows.values()].filter((row) => row.userId === userId).map((row) => row.record);
  }

  private hasName(userId: string, name: string, exceptId?: string): boolean {
    return this.ownedBy(userId).some(
      (row) => row.name.toLowerCase() === name.toLowerCase() && row.id !== exceptId,
    );
  }
}
