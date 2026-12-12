"use client";

import { onlineManager, useMutation, useQueryClient } from "@tanstack/react-query";
import { v7 as uuidv7 } from "uuid";
import { useApiClient } from "@/lib/api-client-context";
import { sendOrQueue, type SendOrQueueCallbacks } from "@/lib/offline-writes";
import type { Activity } from "../types";
import {
  activityWrites,
  type CreateActivityVariables,
  type DeleteActivityVariables,
  type NewActivityBody,
  refreshActivities,
  type UpdateActivityVariables,
} from "./activity-writes";

/** Today's saves, which wait for a connection when offline (ADR 0025, step 4). */
function useActivityWrites() {
  return activityWrites(useApiClient(), useQueryClient());
}

/**
 * Adds an activity. It gets its ID on this device, so a save retried after a lost answer is
 * saved once, and offline it is queued and shown at once.
 */
export function useCreateActivity() {
  const mutation = useMutation(useActivityWrites().create);
  return {
    ...mutation,
    save: (body: Omit<NewActivityBody, "id">, callbacks?: SendOrQueueCallbacks) => {
      const variables: CreateActivityVariables = { body: { ...body, id: uuidv7() } };
      sendOrQueue(mutation, variables, callbacks);
    },
  };
}

export function useUpdateActivity() {
  const mutation = useMutation(useActivityWrites().update);
  return {
    ...mutation,
    save: (variables: UpdateActivityVariables, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, variables, callbacks);
    },
  };
}

export function useDeleteActivity() {
  const mutation = useMutation(useActivityWrites().delete);
  return {
    ...mutation,
    save: (variables: DeleteActivityVariables, callbacks?: SendOrQueueCallbacks) => {
      sendOrQueue(mutation, variables, callbacks);
    },
  };
}

/** Moves every activity not done on one day to another. Needs a connection. */
export function useMoveUnfinished() {
  const queryClient = useQueryClient();
  return useApiClient().queryHooks.useMutation("post", "/v1/activities/move-unfinished", {
    onSuccess: () => refreshActivities(queryClient),
  });
}

/**
 * Ticks an activity done or not done. The list and the progress ring show the tick at once,
 * because they include waiting saves; if the server refuses it, it drops out of them again.
 */
export function useTickActivity() {
  const mutation = useMutation(useActivityWrites().update);
  return {
    ...mutation,
    /** Resolves once the tick is saved, refused or queued; a refusal shows through `isError`. */
    tick: async (activity: Activity, isDone: boolean): Promise<void> => {
      const variables = { params: { path: { activityId: activity.id } }, body: { isDone } };
      if (!onlineManager.isOnline()) {
        sendOrQueue(mutation, variables);
        return;
      }
      try {
        // mutateAsync, not mutate: quick ticks on several rows share this hook, and each must
        // settle even after a later tick took over the hook's state.
        await mutation.mutateAsync(variables);
      } catch {
        // Shown by the list through `isError`.
      }
    },
  };
}
