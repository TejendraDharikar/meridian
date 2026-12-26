import type { components } from "@meridian/contract";
import type { QueryClient } from "@tanstack/react-query";
import { z } from "zod";
import type { ApiClient } from "@/lib/api-client";
import { dataOrThrow } from "@/lib/api-result";
import { offlineWriteOptions, type OfflineWriteVariables } from "@/lib/offline-writes";
import { gymKeys } from "./use-gym";

/** A finished workout always carries its phone-made ID, so a retried save is saved once. */
export type NewWorkoutBody = components["schemas"]["CreateWorkoutRequest"] & { id: string };

export interface CreateWorkoutVariables extends OfflineWriteVariables {
  body: NewWorkoutBody;
}

/** Name of the save that can wait offline, as stored with each waiting one. */
export const WORKOUT_WRITE = { create: "createWorkout" } as const;

/** Finishing a workout can wait for a connection (ADR 0032): gyms often have none. */
export function workoutWrites(api: ApiClient, queryClient: QueryClient) {
  return {
    create: offlineWriteOptions({
      name: WORKOUT_WRITE.create,
      refresh: () => queryClient.invalidateQueries({ queryKey: gymKeys.all }),
      send: async ({ body }: CreateWorkoutVariables) =>
        dataOrThrow(await api.POST("/v1/workouts", { body })),
    }),
  };
}

const waitingWorkoutSchema = z.object({
  body: z.object({
    id: z.string(),
    name: z.string(),
    date: z.string(),
    exercises: z.array(z.object({ sets: z.array(z.unknown()) })),
  }),
});

export interface WaitingWorkout {
  id: string;
  name: string;
  date: string;
  setCount: number;
}

/** What to show of a waiting save, checked because it may come from an older version of the app. */
export function readWaitingWorkout(name: unknown, variables: unknown): WaitingWorkout | undefined {
  if (name !== WORKOUT_WRITE.create) return undefined;
  const parsed = waitingWorkoutSchema.safeParse(variables);
  if (!parsed.success) return undefined;
  const { exercises, ...workout } = parsed.data.body;
  return {
    id: workout.id,
    name: workout.name,
    date: workout.date,
    setCount: exercises.reduce((count, { sets }) => count + sets.length, 0),
  };
}
