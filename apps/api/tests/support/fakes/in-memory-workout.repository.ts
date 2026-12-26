import { randomUUID } from "node:crypto";
import type { DateRange } from "../../../src/lib/calendar-date.js";
import type {
  DatedSet,
  NewWorkout,
  TrainingSet,
  WorkoutDay,
  WorkoutListQuery,
  WorkoutRecord,
  WorkoutRepository,
} from "../../../src/repositories/workout.repository.js";
import type { InMemoryExerciseRepository } from "./in-memory-exercise.repository.js";

interface Owned {
  userId: string;
  record: WorkoutRecord;
}

function newestFirst(a: WorkoutRecord, b: WorkoutRecord): number {
  return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
}

export class InMemoryWorkoutRepository implements WorkoutRepository {
  private readonly rows = new Map<string, Owned>();

  constructor(private readonly exercises: InMemoryExerciseRepository) {}

  list(userId: string, { after, take }: WorkoutListQuery): Promise<WorkoutRecord[]> {
    const rows = this.ownedBy(userId)
      .sort(newestFirst)
      .filter(
        (row) => !after || row.date < after.date || (row.date === after.date && row.id < after.id),
      );
    return Promise.resolve(rows.slice(0, take));
  }

  findById(userId: string, id: string): Promise<WorkoutRecord | null> {
    return Promise.resolve(this.ownedBy(userId).find((row) => row.id === id) ?? null);
  }

  create(userId: string, workout: NewWorkout): Promise<WorkoutRecord> {
    return Promise.resolve(this.save(userId, randomUUID(), workout));
  }

  createWithId(
    userId: string,
    id: string,
    workout: NewWorkout,
  ): Promise<WorkoutRecord | undefined> {
    return Promise.resolve(this.rows.has(id) ? undefined : this.save(userId, id, workout));
  }

  async replace(userId: string, id: string, workout: NewWorkout): Promise<WorkoutRecord | null> {
    return (await this.findById(userId, id)) ? this.save(userId, id, workout) : null;
  }

  async delete(userId: string, id: string): Promise<boolean> {
    return (await this.findById(userId, id)) ? this.rows.delete(id) : false;
  }

  listSetsOfExercise(userId: string, exerciseId: string): Promise<DatedSet[]> {
    const rows = this.ownedBy(userId)
      .sort(newestFirst)
      .reverse()
      .flatMap(({ id, date, exercises }) =>
        exercises
          .filter((exercise) => exercise.exerciseId === exerciseId)
          .flatMap(({ sets }) => sets.map((set) => ({ workoutId: id, date, ...set }))),
      );
    return Promise.resolve(rows);
  }

  listWorkoutDays(userId: string, range: DateRange): Promise<WorkoutDay[]> {
    return Promise.resolve(
      this.inRange(userId, range).map(({ date, minutes }) => ({ date, minutes })),
    );
  }

  async listTrainingSets(userId: string, range: DateRange): Promise<TrainingSet[]> {
    const known = new Map((await this.exercises.list(userId)).map((row) => [row.id, row]));
    return this.inRange(userId, range).flatMap(({ date, exercises }) =>
      exercises.flatMap(({ exerciseId, sets }) => {
        const muscleGroup = known.get(exerciseId)?.muscleGroup;
        if (!muscleGroup) return [];
        return sets.map(({ reps, weightGrams }) => ({ date, reps, weightGrams, muscleGroup }));
      }),
    );
  }

  private save(userId: string, id: string, workout: NewWorkout): WorkoutRecord {
    const now = new Date();
    const record = { id, ...workout, createdAt: now, updatedAt: now };
    this.rows.set(id, { userId, record });
    return record;
  }

  private ownedBy(userId: string): WorkoutRecord[] {
    return [...this.rows.values()].filter((row) => row.userId === userId).map((row) => row.record);
  }

  private inRange(userId: string, { first, last }: DateRange): WorkoutRecord[] {
    return this.ownedBy(userId).filter((row) => row.date >= first && row.date <= last);
  }
}
