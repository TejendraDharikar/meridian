import type { components } from "@meridian/contract";
import { http, HttpResponse } from "msw";
import type {
  Exercise,
  ExerciseProgress,
  GymTrend,
  Workout,
  WorkoutTemplate,
} from "@/features/gym/types";
import { apiUrl } from "./api-url";
import { PROBLEM_HEADERS, problem, TEST_USER } from "./fixtures";
import { makeWorkout } from "./gym-fixtures";
import { server } from "./msw-server";

type CreateWorkoutRequest = components["schemas"]["CreateWorkoutRequest"];
type UpdateExerciseRequest = components["schemas"]["UpdateExerciseRequest"];

interface FakeGymOptions {
  exercises?: Exercise[];
  workouts?: Workout[];
  templates?: WorkoutTemplate[];
  /** Progress per exercise id; any other exercise was never trained. */
  progress?: Record<string, Partial<ExerciseProgress>>;
  trend?: GymTrend;
  /** Exercises that a workout uses, which cannot be deleted. */
  usedExerciseIds?: string[];
}

const NO_RECORDS: ExerciseProgress["records"] = {
  heaviestWeightGrams: null,
  bestOneRepMaxGrams: null,
  mostReps: null,
  longestSeconds: null,
  farthestMeters: null,
};

/** MSW handlers that behave like the gym endpoints over in-memory lists. */
export function useFakeGymApi(options: FakeGymOptions = {}) {
  const { progress = {}, trend = { weeks: [], muscleGroups: [] }, usedExerciseIds = [] } = options;
  const state = {
    exercises: options.exercises ?? [],
    workouts: options.workouts ?? [],
    templates: options.templates ?? [],
  };
  const savedWorkouts: CreateWorkoutRequest[] = [];

  server.use(
    http.get(apiUrl("/v1/me"), () => HttpResponse.json(TEST_USER)),
    http.get(apiUrl("/v1/exercises"), () => HttpResponse.json({ items: state.exercises })),
    http.patch<{ id: string }, UpdateExerciseRequest>(
      apiUrl("/v1/exercises/:id"),
      async ({ params, request }) => {
        const existing = state.exercises.find((exercise) => exercise.id === params.id);
        if (!existing) return new HttpResponse(null, { status: 404 });
        const updated = { ...existing, ...(await request.json()) };
        state.exercises = state.exercises.map((exercise) =>
          exercise.id === updated.id ? updated : exercise,
        );
        return HttpResponse.json(updated);
      },
    ),
    http.delete(apiUrl("/v1/exercises/:id"), ({ params }) => {
      if (usedExerciseIds.includes(String(params.id))) {
        return HttpResponse.json(
          problem(409, "Conflict", { detail: "This exercise is used in a workout" }),
          { status: 409, headers: PROBLEM_HEADERS },
        );
      }
      state.exercises = state.exercises.filter((exercise) => exercise.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl("/v1/exercises/:id/progress"), ({ params }) => {
      const exerciseId = String(params.id);
      return HttpResponse.json({
        exerciseId,
        lastWorkout: null,
        records: NO_RECORDS,
        points: [],
        ...progress[exerciseId],
      });
    }),
    http.get(apiUrl("/v1/workouts"), () =>
      HttpResponse.json({ items: state.workouts, nextCursor: null }),
    ),
    http.post<never, CreateWorkoutRequest>(apiUrl("/v1/workouts"), async ({ request }) => {
      const body = await request.json();
      savedWorkouts.push(body);
      const workout = makeWorkout(body);
      state.workouts = [workout, ...state.workouts];
      return HttpResponse.json(workout, { status: 201 });
    }),
    http.delete(apiUrl("/v1/workouts/:id"), ({ params }) => {
      state.workouts = state.workouts.filter((workout) => workout.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl("/v1/workout-templates"), () => HttpResponse.json({ items: state.templates })),
    http.get(apiUrl("/v1/gym/trend"), () => HttpResponse.json(trend)),
  );
  return { state, savedWorkouts };
}
