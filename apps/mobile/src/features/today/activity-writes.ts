import type { components } from "@meridian/contract";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import {
  isAlreadyGone,
  offlineWriteOptions,
  type OfflineWriteVariables,
} from "@/lib/offline-writes";

type Schemas = components["schemas"];

/** A new activity always carries its phone-made ID, so a retried save is saved once. */
export type NewActivityBody = Schemas["CreateActivityRequest"] & { id: string };

export interface CreateActivityVariables extends OfflineWriteVariables {
  body: NewActivityBody;
}

export interface UpdateActivityVariables extends OfflineWriteVariables {
  params: { path: { activityId: string } };
  body: Schemas["UpdateActivityRequest"];
}

export interface DeleteActivityVariables extends OfflineWriteVariables {
  params: { path: { activityId: string } };
}

/** Names of the activity saves that can wait offline, as stored with each waiting save. */
export const ACTIVITY_WRITE = {
  create: "createActivity",
  update: "updateActivity",
  delete: "deleteActivity",
} as const;

/** First part of every day's activities key (see dayActivitiesKey). */
const ALL_DAYS_KEY = ["activities"] as const;

/** The activity saves that can wait for a connection (ADR 0028). */
export function activityWrites(api: ApiClient, queryClient: QueryClient) {
  const refresh = () => queryClient.invalidateQueries({ queryKey: ALL_DAYS_KEY });
  return {
    create: offlineWriteOptions({
      name: ACTIVITY_WRITE.create,
      refresh,
      send: async ({ body }: CreateActivityVariables) =>
        dataOrThrow(await api.POST("/v1/activities", { body })),
    }),
    update: offlineWriteOptions({
      name: ACTIVITY_WRITE.update,
      refresh,
      send: async ({ params, body }: UpdateActivityVariables) =>
        dataOrThrow(await api.PATCH("/v1/activities/{activityId}", { params, body })),
    }),
    delete: offlineWriteOptions({
      name: ACTIVITY_WRITE.delete,
      refresh,
      send: async ({ params }: DeleteActivityVariables) => {
        const answer = await api.DELETE("/v1/activities/{activityId}", { params });
        // Deleted on another device, or by an earlier send whose answer was lost: done either way.
        if (isAlreadyGone(answer.response)) return;
        throwIfProblem(answer);
      },
    }),
  };
}
