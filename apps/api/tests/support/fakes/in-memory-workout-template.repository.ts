import { randomUUID } from "node:crypto";
import { ConflictError } from "../../../src/errors/app-errors.js";
import type {
  NewWorkoutTemplate,
  WorkoutTemplateRecord,
  WorkoutTemplateRepository,
} from "../../../src/repositories/workout-template.repository.js";

interface Owned {
  userId: string;
  record: WorkoutTemplateRecord;
}

export class InMemoryWorkoutTemplateRepository implements WorkoutTemplateRepository {
  private readonly rows = new Map<string, Owned>();

  list(userId: string): Promise<WorkoutTemplateRecord[]> {
    return Promise.resolve(this.ownedBy(userId).sort((a, b) => a.name.localeCompare(b.name)));
  }

  create(userId: string, template: NewWorkoutTemplate): Promise<WorkoutTemplateRecord> {
    return this.save(userId, randomUUID(), template);
  }

  replace(
    userId: string,
    id: string,
    template: NewWorkoutTemplate,
  ): Promise<WorkoutTemplateRecord | null> {
    if (this.rows.get(id)?.userId !== userId) return Promise.resolve(null);
    return this.save(userId, id, template);
  }

  delete(userId: string, id: string): Promise<boolean> {
    return Promise.resolve(this.rows.get(id)?.userId === userId && this.rows.delete(id));
  }

  private save(
    userId: string,
    id: string,
    template: NewWorkoutTemplate,
  ): Promise<WorkoutTemplateRecord> {
    const isTaken = this.ownedBy(userId).some(
      (row) => row.name.toLowerCase() === template.name.toLowerCase() && row.id !== id,
    );
    if (isTaken) return Promise.reject(new ConflictError("duplicate template"));
    const now = new Date();
    const exercises = template.exercises.map((planned) => ({
      ...planned,
      targetReps: planned.targetReps ?? null,
      targetSeconds: planned.targetSeconds ?? null,
    }));
    const record = { id, name: template.name, exercises, createdAt: now, updatedAt: now };
    this.rows.set(id, { userId, record });
    return Promise.resolve(record);
  }

  private ownedBy(userId: string): WorkoutTemplateRecord[] {
    return [...this.rows.values()].filter((row) => row.userId === userId).map((row) => row.record);
  }
}
