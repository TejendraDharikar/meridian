import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import {
  defaultShouldDehydrateMutation,
  defaultShouldDehydrateQuery,
  dehydrate,
  type DehydrateOptions,
  type QueryClient,
} from "@tanstack/react-query";
import type {
  PersistedClient,
  PersistQueryClientOptions,
} from "@tanstack/react-query-persist-client";
import { forgetDeviceDrafts } from "@/lib/device-drafts";
import { isOfflineWrite } from "@/lib/offline-writes";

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

// What of the cache is saved: everything the defaults keep, plus waiting saves already on their
// way (see keepSendsWaiting), and nothing while forgetting.
const SAVED_PARTS: DehydrateOptions = {
  shouldDehydrateQuery: (query) => !isForgetting && defaultShouldDehydrateQuery(query),
  shouldDehydrateMutation: (mutation) =>
    !isForgetting &&
    (defaultShouldDehydrateMutation(mutation) ||
      (isOfflineWrite(mutation) && mutation.state.status === "pending")),
};

// Removes the listener saveWhenLeaving added last, so it is only ever added once.
let stopSavingWhenLeaving: (() => void) | undefined;

/** This browser's local storage, or undefined on the server and where storage is blocked. */
function deviceStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * A waiting save that is being sent when the page goes away may never reach the server. So it is
 * saved as still waiting, and the next visit sends it again. Sending twice is safe: a new entry
 * carries its device-made id, which the server answers with the entry it already has (step 3),
 * edits set the same values again, and a delete treats "already gone" as done.
 */
function keepSendsWaiting(saved: PersistedClient): PersistedClient {
  const mutations = saved.clientState.mutations.map((mutation) =>
    mutation.state.status === "pending"
      ? { ...mutation, state: { ...mutation.state, isPaused: true } }
      : mutation,
  );
  return { ...saved, clientState: { ...saved.clientState, mutations } };
}

function serializeSavedData(saved: PersistedClient): string {
  return JSON.stringify(keepSendsWaiting(saved));
}

/**
 * How the query cache is saved on this device (at most once a second) and restored on the next
 * visit (ADR 0025). Does nothing on the server.
 */
export function createSavedDataOptions(): Omit<PersistQueryClientOptions, "queryClient"> {
  return {
    persister: createAsyncStoragePersister({
      storage: deviceStorage(),
      key: SAVED_DATA_KEY,
      serialize: serializeSavedData,
    }),
    maxAge: SAVED_DATA_MAX_AGE_MS,
    buster: SAVED_DATA_BUSTER,
    dehydrateOptions: SAVED_PARTS,
  };
}

/** Writes the cache to this device now, in the shape the persister restores. */
function saveNow(queryClient: QueryClient): void {
  const saved: PersistedClient = {
    buster: SAVED_DATA_BUSTER,
    timestamp: Date.now(),
    clientState: dehydrate(queryClient, SAVED_PARTS),
  };
  try {
    deviceStorage()?.setItem(SAVED_DATA_KEY, serializeSavedData(saved));
  } catch {
    // Storage is blocked or full; the throttled save had no better chance.
  }
}

/**
 * Saves the cache at once when the page is left: reloaded, closed or swapped for another
 * address. The usual save trails each change by up to a second, and a page that goes away in
 * that second would lose an offline change still waiting to be sent. Call it only once the saved
 * copy is restored: before that, the cache is empty and would overwrite it.
 */
export function saveWhenLeaving(queryClient: QueryClient): void {
  stopSavingWhenLeaving?.();
  const save = () => {
    saveNow(queryClient);
  };
  window.addEventListener("pagehide", save);
  stopSavingWhenLeaving = () => {
    window.removeEventListener("pagehide", save);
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
 * Drops every cached query, unfinished drafts and this device's saved copy, so the next person to use the device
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
  forgetDeviceDrafts();
  try {
    deviceStorage()?.removeItem(SAVED_DATA_KEY);
  } catch {
    // Storage is blocked, so nothing was saved.
  }
}
