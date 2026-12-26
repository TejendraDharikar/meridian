import type { components } from "@meridian/contract";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import { useServices } from "@/lib/services";
import type { GymTrendLength, WorkoutDetails } from "./types";

type Schemas = components["schemas"];

const WORKOUTS_PER_PAGE = 10;
/** The first page has no cursor. */
const FIRST_PAGE: string | undefined = undefined;

/** Cache keys for the gym, shared by the screens and the writes that change them. */
export const gymKeys = {
  all: ["gym"] as const,
  exercises: ["gym", "exercises"] as const,
  progress: (exerciseId: string) => ["gym", "progress", exerciseId] as const,
  workouts: ["gym", "workouts"] as const,
  templates: ["gym", "templates"] as const,
  trend: (weeks: GymTrendLength) => ["gym", "trend", weeks] as const,
};

export function useExercises() {
  const { api } = useServices();
  return useQuery({
    queryKey: gymKeys.exercises,
    queryFn: async () => dataOrThrow(await api.GET("/v1/exercises")).items,
  });
}

/** Last time's sets, the records and the recent workouts of one exercise. */
export function useExerciseProgress(exerciseId: string) {
  const { api } = useServices();
  return useQuery({
    queryKey: gymKeys.progress(exerciseId),
    queryFn: async () =>
      dataOrThrow(
        await api.GET("/v1/exercises/{exerciseId}/progress", { params: { path: { exerciseId } } }),
      ),
  });
}

/** Past workouts, newest first, a page at a time. */
export function useWorkouts() {
  const { api } = useServices();
  return useInfiniteQuery({
    queryKey: gymKeys.workouts,
    initialPageParam: FIRST_PAGE,
    getNextPageParam: (page: { nextCursor: string | null }) => page.nextCursor ?? undefined,
    queryFn: async ({ pageParam }) =>
      dataOrThrow(
        await api.GET("/v1/workouts", {
          params: { query: { limit: WORKOUTS_PER_PAGE, cursor: pageParam } },
        }),
      ),
  });
}

export function useWorkoutTemplates() {
  const { api } = useServices();
  return useQuery({
    queryKey: gymKeys.templates,
    queryFn: async () => dataOrThrow(await api.GET("/v1/workout-templates")).items,
  });
}

/** Totals per week. The last chart stays while another length loads. */
export function useGymTrend(weeks: GymTrendLength) {
  const { api } = useServices();
  return useQuery({
    queryKey: gymKeys.trend(weeks),
    placeholderData: keepPreviousData,
    queryFn: async () =>
      dataOrThrow(await api.GET("/v1/gym/trend", { params: { query: { weeks } } })),
  });
}

/** Everything in the gym is worked out from workouts and exercises, so any change refreshes it. */
export function useInvalidateGym() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: gymKeys.all });
}

// The changes below need a connection; only finishing a workout can wait (workout-writes.ts).

export function useReplaceWorkout() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async ({ workoutId, body }: { workoutId: string; body: WorkoutDetails }) =>
      dataOrThrow(
        await api.PUT("/v1/workouts/{workoutId}", { params: { path: { workoutId } }, body }),
      ),
  });
}

export function useDeleteWorkout() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async (workoutId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/workouts/{workoutId}", { params: { path: { workoutId } } }),
      );
    },
  });
}

/** Adds an exercise. */
export function useCreateExercise() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async (body: Schemas["CreateExerciseRequest"]) =>
      dataOrThrow(await api.POST("/v1/exercises", { body })),
  });
}

export function useUpdateExercise() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async (change: { exerciseId: string; body: Schemas["UpdateExerciseRequest"] }) =>
      dataOrThrow(
        await api.PATCH("/v1/exercises/{exerciseId}", {
          params: { path: { exerciseId: change.exerciseId } },
          body: change.body,
        }),
      ),
  });
}

export function useDeleteExercise() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async (exerciseId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/exercises/{exerciseId}", { params: { path: { exerciseId } } }),
      );
    },
  });
}

export type TemplateDetails = Pick<Schemas["WorkoutTemplate"], "name" | "exercises">;

/** Adds a template, or replaces the one with the given ID. */
export function useSaveTemplate() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async ({ id, body }: { id?: string | undefined; body: TemplateDetails }) =>
      dataOrThrow(
        id === undefined
          ? await api.POST("/v1/workout-templates", { body })
          : await api.PUT("/v1/workout-templates/{workoutTemplateId}", {
              params: { path: { workoutTemplateId: id } },
              body,
            }),
      ),
  });
}

export function useDeleteTemplate() {
  const { api } = useServices();
  return useMutation({
    onSuccess: useInvalidateGym(),
    mutationFn: async (workoutTemplateId: string) => {
      throwIfProblem(
        await api.DELETE("/v1/workout-templates/{workoutTemplateId}", {
          params: { path: { workoutTemplateId } },
        }),
      );
    },
  });
}
