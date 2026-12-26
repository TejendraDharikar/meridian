import { useMutation, useMutationState, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import { isOfflineWrite, sendOrQueue, type SendOrQueueCallbacks } from "@/lib/offline-writes";
import { useServices } from "@/lib/services";
import {
  type NewWorkoutBody,
  readWaitingWorkout,
  type WaitingWorkout,
  workoutWrites,
} from "./workout-writes";

/** Saves a finished workout; offline it waits on the phone and the screen moves on. */
export function useFinishWorkout() {
  const { api } = useServices();
  const mutation = useMutation(workoutWrites(api, useQueryClient()).create);
  return {
    ...mutation,
    save: (body: NewWorkoutBody, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, { body }, callbacks);
    },
  };
}

/** Finished workouts that have not reached the server yet, oldest first. */
export function useWaitingWorkouts(): WaitingWorkout[] {
  const waiting = useMutationState({
    filters: { status: "pending", predicate: isOfflineWrite },
    select: (mutation) =>
      readWaitingWorkout(mutation.options.mutationKey?.[1], mutation.state.variables),
  });
  return useMemo(() => waiting.filter((workout) => workout !== undefined), [waiting]);
}
