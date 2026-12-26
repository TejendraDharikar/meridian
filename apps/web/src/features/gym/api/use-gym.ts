"use client";

import {
  keepPreviousData,
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useApiClient } from "@/lib/api-client-context";
import type { GymTrendLength } from "../types";
import { gymQueries } from "./gym-queries";

export function useExercises() {
  return useQuery(gymQueries.exercises(useApiClient()));
}

export function useExerciseProgress(exerciseId: string) {
  return useQuery(gymQueries.progress(useApiClient(), exerciseId));
}

export function useWorkouts() {
  return useInfiniteQuery(gymQueries.workouts(useApiClient()));
}

export function useWorkoutTemplates() {
  return useQuery(gymQueries.templates(useApiClient()));
}

/** Keeps the last chart while another length loads, so its bars slide to the new heights. */
export function useGymTrend(weeks: GymTrendLength) {
  return useQuery({
    ...gymQueries.trend(useApiClient(), weeks),
    placeholderData: keepPreviousData,
  });
}

/** Everything in the gym is worked out from workouts and exercises, so any change refreshes it. */
function useInvalidateGym() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: gymQueries.all() });
}

export function useCreateWorkout() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("post", "/v1/workouts", { onSuccess });
}

export function useReplaceWorkout() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("put", "/v1/workouts/{workoutId}", { onSuccess });
}

export function useDeleteWorkout() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("delete", "/v1/workouts/{workoutId}", { onSuccess });
}

export function useCreateExercise() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("post", "/v1/exercises", { onSuccess });
}

export function useUpdateExercise() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("patch", "/v1/exercises/{exerciseId}", {
    onSuccess,
  });
}

export function useDeleteExercise() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("delete", "/v1/exercises/{exerciseId}", {
    onSuccess,
  });
}

export function useCreateTemplate() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("post", "/v1/workout-templates", { onSuccess });
}

export function useReplaceTemplate() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation("put", "/v1/workout-templates/{workoutTemplateId}", {
    onSuccess,
  });
}

export function useDeleteTemplate() {
  const onSuccess = useInvalidateGym();
  return useApiClient().queryHooks.useMutation(
    "delete",
    "/v1/workout-templates/{workoutTemplateId}",
    { onSuccess },
  );
}
