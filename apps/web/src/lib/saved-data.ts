import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  defaultShouldDehydrateMutation,
  defaultShouldDehydrateQuery,
  type QueryClient,
} from "@tanstack/react-query";
import type { PersistQueryClientOptions } from "@tanstack/react-query-persist-client";

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SAVED_DATA_DAYS = 7;
const SAVED_DATA_KEY = "meridian-saved-data";

/**
 * Data saved on the device is dropped after a week without opening the app (ADR 0025). Every
 * change to the cache saves it again, so regular use keeps it.
 */
export const SAVED_DATA_MAX_AGE_MS = SAVED_DATA_DAYS * MS_PER_DAY;

// Changes whenever the API contract does (next.config.ts), so data saved in an older shape is
// dropped instead of being shown to code that expects the new one.
const SAVED_DATA_BUSTER = process.env.API_CONTRACT_HASH ?? "";

// True only while forgetSavedData clears the cache.
let isForgetting = false;

/** This browser's local storage, or undefined on the server and where storage is blocked. */
function deviceStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * How the query cache is saved on this device (at most once a second) and restored on the next
 * visit (ADR 0025). Does nothing on the server.
 */
export function createSavedDataOptions(): Omit<PersistQueryClientOptions, "queryClient"> {
  return {
    persister: createAsyncStoragePersister({ storage: deviceStorage(), key: SAVED_DATA_KEY }),
    maxAge: SAVED_DATA_MAX_AGE_MS,
    buster: SAVED_DATA_BUSTER,
    dehydrateOptions: {
      shouldDehydrateQuery: (query) => !isForgetting && defaultShouldDehydrateQuery(query),
      shouldDehydrateMutation: (mutation) =>
        !isForgetting && defaultShouldDehydrateMutation(mutation),
    },
  };
}

/**
 * Restored data is only the last copy this device saved, and saving trails each change by up to
 * a second. So all of it counts as out of date: screens show it at once and fetch it again when
 * there is a connection.
 */
export function markRestoredDataOutOfDate(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ refetchType: "none" });
}

/**
 * Drops every cached query and this device's saved copy, so the next person to use the device
 * sees none of it. Clearing removes the queries one at a time and each removal saves the cache,
 * so those saves leave every query out: otherwise they would write back the queries not yet
 * removed, after the copy is gone. Skipping those saves would not do: a save waiting for the
 * throttle would then write the cache as it was before clearing.
 */
export function forgetSavedData(queryClient: QueryClient): void {
  isForgetting = true;
  try {
    queryClient.clear();
  } finally {
    isForgetting = false;
  }
  try {
    deviceStorage()?.removeItem(SAVED_DATA_KEY);
  } catch {
    // Storage is blocked, so nothing was saved.
  }
}
