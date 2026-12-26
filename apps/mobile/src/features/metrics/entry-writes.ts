import type { components } from "@meridian/contract";
import type { QueryClient } from "@tanstack/react-query";
import type { ApiClient } from "@/lib/api-client";
import { dataOrThrow, throwIfProblem } from "@/lib/api-result";
import type { CalendarDate } from "@/lib/dates";
import {
  isAlreadyGone,
  offlineWriteOptions,
  type OfflineWriteVariables,
} from "@/lib/offline-writes";
import { metricKeys } from "./metric-keys";

export interface RemoveEntryVariables extends OfflineWriteVariables {
  params: { path: { metricId: string; date: CalendarDate } };
}

export interface SaveEntryVariables extends RemoveEntryVariables {
  body: components["schemas"]["UpsertMetricEntryRequest"];
}

/** Names of the value saves that can wait offline, as stored with each waiting one. */
export const ENTRY_WRITE = { save: "saveMetricEntry", remove: "removeMetricEntry" } as const;

/**
 * Logging a day's value, and removing one, can wait for a connection (ADR 0032). A metric has one
 * value per day, so sending a save twice changes nothing and needs no phone-made ID.
 */
export function entryWrites(api: ApiClient, queryClient: QueryClient) {
  const refresh = ({ params }: RemoveEntryVariables) =>
    queryClient.invalidateQueries({ queryKey: metricKeys.entries(params.path.metricId) });
  return {
    save: offlineWriteOptions({
      name: ENTRY_WRITE.save,
      refresh,
      send: async ({ params, body }: SaveEntryVariables) =>
        dataOrThrow(await api.PUT("/v1/metrics/{metricId}/entries/{date}", { params, body })),
    }),
    remove: offlineWriteOptions({
      name: ENTRY_WRITE.remove,
      refresh,
      send: async ({ params }: RemoveEntryVariables) => {
        const answer = await api.DELETE("/v1/metrics/{metricId}/entries/{date}", { params });
        if (isAlreadyGone(answer.response)) return;
        throwIfProblem(answer);
      },
    }),
  };
}
