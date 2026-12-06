import type { PersistedClient } from "@tanstack/react-query-persist-client";
import { createSavedDataOptions } from "@/lib/saved-data";

/** The one query in the saved cache, and the title of the activity it holds. */
export const SAVED_QUERY_KEY = ["get", "/v1/activities"];
export const SAVED_ACTIVITY_TITLE = "An earlier user's activity";

/** What TanStack Query saves for a cache, with one query in it. */
export function savedClient(): PersistedClient {
  return {
    timestamp: Date.now(),
    buster: "",
    clientState: {
      mutations: [],
      queries: [
        {
          queryKey: SAVED_QUERY_KEY,
          queryHash: JSON.stringify(SAVED_QUERY_KEY),
          dehydratedAt: Date.now(),
          state: {
            data: [{ title: SAVED_ACTIVITY_TITLE }],
            dataUpdateCount: 1,
            dataUpdatedAt: Date.now(),
            error: null,
            errorUpdateCount: 0,
            errorUpdatedAt: 0,
            fetchFailureCount: 0,
            fetchFailureReason: null,
            fetchMeta: null,
            isInvalidated: false,
            status: "success",
            fetchStatus: "idle",
          },
        },
      ],
    },
  };
}

/** Saves a cache on this device the way the app does, as if someone had used it before. */
export async function saveDataOnDevice(): Promise<void> {
  await createSavedDataOptions().persister.persistClient(savedClient());
}

/** The cache saved on this device, or undefined when there is none. */
export async function savedDataOnDevice(): Promise<PersistedClient | undefined> {
  return await createSavedDataOptions().persister.restoreClient();
}
