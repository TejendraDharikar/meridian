import type { components } from "@meridian/contract";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import {
  isAlreadyGone,
  offlineWriteKey,
  offlineWriteOptions,
  type OfflineWriteVariables,
} from "@/lib/offline-writes";
import { activityQueries } from "./activity-queries";

type Schemas = components["schemas"];

/** A new activity always carries its device-made ID, so a retried save is saved once. */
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

export const ACTIVITY_WRITE_KEYS = {
  create: offlineWriteKey(ACTIVITY_WRITE.create),
  update: offlineWriteKey(ACTIVITY_WRITE.update),
  delete: offlineWriteKey(ACTIVITY_WRITE.delete),
};

/** Refetches every day list and summary: an edit can move an activity to another day. */
export function refreshActivities(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: activityQueries.allDays() }),
    queryClient.invalidateQueries({ queryKey: activityQueries.allSummaries() }),
  ]);
}

/** The activity saves that can wait for a connection (ADR 0025, step 4). */
export function activityWrites(api: ApiClient, queryClient: QueryClient) {
  const refresh = () => refreshActivities(queryClient);
  return {
    create: offlineWriteOptions({
      name: ACTIVITY_WRITE.create,
      refresh,
      send: async ({ body }: CreateActivityVariables) => {
        const { data, error } = await api.fetchClient.POST("/v1/activities", { body });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    }),
    update: offlineWriteOptions({
      name: ACTIVITY_WRITE.update,
      refresh,
      send: async ({ params, body }: UpdateActivityVariables) => {
        const { data, error } = await api.fetchClient.PATCH("/v1/activities/{activityId}", {
          params,
          body,
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error) throw error;
        return data;
      },
    }),
    delete: offlineWriteOptions({
      name: ACTIVITY_WRITE.delete,
      refresh,
      send: async ({ params }: DeleteActivityVariables) => {
        const { error, response } = await api.fetchClient.DELETE("/v1/activities/{activityId}", {
          params,
        });
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- problem details, not an Error
        if (error && !isAlreadyGone(response)) throw error;
      },
    }),
  };
}
