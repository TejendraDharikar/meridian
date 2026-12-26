import type { components } from "@meridian/contract";
import type {
  Exercise,
  ExerciseProgress,
  GymTrend,
  Workout,
  WorkoutTemplate,
} from "@/features/gym/types";
import { problem, USER } from "./api-data";
import { json, type SentRequest } from "./fake-fetch";
import { makeTemplate, makeWorkout } from "./gym-fixtures";

type CreateWorkoutRequest = components["schemas"]["CreateWorkoutRequest"];

const PROGRESS_PATH = /^\/v1\/exercises\/([^/]+)\/progress$/;
const EXERCISE_PATH = /^\/v1\/exercises\/([^/]+)$/;
const WORKOUT_PATH = /^\/v1\/workouts\/([^/]+)$/;
const NO_CONTENT = 204;

const NO_RECORDS: ExerciseProgress["records"] = {
  heaviestWeightGrams: null,
  bestOneRepMaxGrams: null,
  mostReps: null,
  longestSeconds: null,
  farthestMeters: null,
};

interface FakeGymOptions {
  exercises?: Exercise[];
  workouts?: Workout[];
  templates?: WorkoutTemplate[];
  /** Progress per exercise ID; any other exercise was never trained. */
  progress?: Record<string, Partial<ExerciseProgress>>;
  trend?: GymTrend;
  /** Exercises that a workout uses, which cannot be deleted. */
  usedExerciseIds?: string[];
}

/**
 * A server holding gym data that remembers changes. `override` answers a request first; return
 * undefined to let the server answer.
 */
export function createFakeGym(
  options: FakeGymOptions,
  override: (request: SentRequest) => Response | undefined = () => undefined,
) {
  const { progress = {}, trend = { weeks: [], muscleGroups: [] }, usedExerciseIds = [] } = options;
  const exercises = new Map(options.exercises?.map((exercise) => [exercise.id, exercise]));
  const workouts = new Map(options.workouts?.map((workout) => [workout.id, workout]));
  const templates = [...(options.templates ?? [])];

  const list = (request: SentRequest): Response | undefined => {
    if (request.method !== "GET") return undefined;
    switch (request.path) {
      case "/v1/me":
        return json(USER);
      case "/v1/exercises":
        return json({ items: [...exercises.values()] });
      case "/v1/workouts":
        return json({ items: [...workouts.values()].reverse(), nextCursor: null });
      case "/v1/workout-templates":
        return json({ items: templates });
      case "/v1/gym/trend":
        return json(trend);
      default:
        return undefined;
    }
  };

  const change = (request: SentRequest): Response | undefined => {
    if (request.path === "/v1/workouts" && request.method === "POST") {
      const workout = makeWorkout(JSON.parse(request.body) as CreateWorkoutRequest);
      workouts.set(workout.id, workout);
      return json(workout, 201);
    }
    if (request.path === "/v1/workout-templates" && request.method === "POST") {
      const template = makeTemplate(JSON.parse(request.body) as Partial<WorkoutTemplate>);
      templates.push(template);
      return json(template, 201);
    }
    const workoutId = WORKOUT_PATH.exec(request.path)?.[1];
    const workout = workoutId === undefined ? undefined : workouts.get(workoutId);
    if (workout && request.method === "PUT") {
      const replaced = { ...workout, ...(JSON.parse(request.body) as Partial<Workout>) };
      workouts.set(workout.id, replaced);
      return json(replaced);
    }
    if (workout && request.method === "DELETE") {
      workouts.delete(workout.id);
      return new Response(null, { status: NO_CONTENT });
    }
    const exerciseId = EXERCISE_PATH.exec(request.path)?.[1];
    const exercise = exerciseId === undefined ? undefined : exercises.get(exerciseId);
    if (exercise && request.method === "PATCH") {
      const updated = { ...exercise, ...(JSON.parse(request.body) as Partial<Exercise>) };
      exercises.set(exercise.id, updated);
      return json(updated);
    }
    if (exerciseId !== undefined && request.method === "DELETE") {
      if (usedExerciseIds.includes(exerciseId)) {
        return problem(409, "Conflict", "This exercise is used in a workout.");
      }
      exercises.delete(exerciseId);
      return new Response(null, { status: NO_CONTENT });
    }
    return undefined;
  };

  const answer = (request: SentRequest): Response => {
    const progressId = PROGRESS_PATH.exec(request.path)?.[1];
    const found =
      override(request) ??
      (progressId === undefined
        ? undefined
        : json({
            exerciseId: progressId,
            lastWorkout: null,
            records: NO_RECORDS,
            points: [],
            ...progress[progressId],
          })) ??
      list(request) ??
      change(request);
    if (!found) throw new Error(`Unexpected ${request.method} ${request.path}`);
    return found;
  };

  return { answer, workouts, exercises, templates };
}
