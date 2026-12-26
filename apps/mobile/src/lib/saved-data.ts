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
import { AppState } from "react-native";
import type { DeviceDraft } from "./device-draft";
import { isOfflineWrite } from "./offline-writes";

/**
 * The query cache saved on the phone, so screens open without a connection (ADR 0028, after the
 * website's ADR 0025). It is restored at start-up before any query runs.
 */

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const SAVED_DATA_DAYS = 7;
export const SAVED_DATA_KEY = "meridian.saved-data";

/**
 * Raise it when the app changes the shape of what it caches without an API contract change, so
 * copies saved in the old shape are dropped. 2: categories are cached as a list, not a Map.
 */
const SAVED_DATA_FORMAT = 2;

/**
 * Data saved on the phone is dropped after a week without opening the app, as on the website.
 * Every change to the cache saves it again, so regular use keeps it.
 */
export const SAVED_DATA_MAX_AGE_MS = SAVED_DATA_DAYS * MS_PER_DAY;

/** The part of AsyncStorage the saved data needs, so tests can pass an in-memory fake. */
export interface DeviceStorage {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
}

export interface SavedData {
  /** For PersistQueryClientProvider. */
  persistOptions: Omit<PersistQueryClientOptions, "queryClient">;
  /**
   * Call once the saved copy is restored: before that, the cache is empty. Sends the saves still
   * waiting from the last run, so register their mutation defaults before restoring.
   */
  afterRestore: () => void;
  /**
   * Drops every cached query, the phone's saved copy and the workout in progress, so the next person to sign in on this
   * phone sees none of it.
   */
  forget: () => Promise<void>;
}

/**
 * A waiting save that is being sent when the app is closed may never reach the server. So it is
 * saved as still waiting, and the next start sends it again. Sending twice is safe: a new entry
 * carries its phone-made ID, which the server answers with the entry it already has, a tick sets
 * the same value again, and a delete treats "already gone" as done.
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
 * Restored data is only the last copy the phone saved, and saving trails each change by up to a
 * second. So all of it counts as out of date: screens show it at once and fetch it again when
 * there is a connection.
 */
function markRestoredDataOutOfDate(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ refetchType: "none" });
}

/**
 * @param contractHash A hash of the API contract the app was built with. Data saved in an older
 *   shape is dropped instead of being shown to code that expects the new one.
 * @param workoutDraft Kept apart from the cache, but forgotten with it.
 */
export function createSavedData(
  queryClient: QueryClient,
  storage: DeviceStorage,
  contractHash: string,
  workoutDraft: DeviceDraft,
): SavedData {
  const buster = `${String(SAVED_DATA_FORMAT)}:${contractHash}`;
  // True only while forget clears the cache.
  let isForgetting = false;

  const savedParts: DehydrateOptions = {
    shouldDehydrateQuery: (query) => !isForgetting && defaultShouldDehydrateQuery(query),
    // Paused saves, which the defaults keep, plus waiting saves already on their way.
    shouldDehydrateMutation: (mutation) =>
      !isForgetting &&
      (defaultShouldDehydrateMutation(mutation) ||
        (isOfflineWrite(mutation) && mutation.state.status === "pending")),
  };

  const saveNow = async () => {
    const saved: PersistedClient = {
      buster,
      timestamp: Date.now(),
      clientState: dehydrate(queryClient, savedParts),
    };
    await storage.setItem(SAVED_DATA_KEY, serializeSavedData(saved)).catch(() => undefined);
  };

  return {
    persistOptions: {
      persister: createAsyncStoragePersister({
        storage,
        key: SAVED_DATA_KEY,
        serialize: serializeSavedData,
      }),
      maxAge: SAVED_DATA_MAX_AGE_MS,
      buster,
      dehydrateOptions: savedParts,
    },
    afterRestore() {
      markRestoredDataOutOfDate(queryClient);
      // Saves still waiting from the last run; offline they wait for the connection.
      void queryClient.resumePausedMutations();
      // The usual save trails each change by up to a second; Android may end an app in the
      // background at any time, so save at once when it goes there.
      AppState.addEventListener("change", (status) => {
        if (status === "background") void saveNow();
      });
    },
    async forget() {
      // Clearing removes the queries one at a time, and each removal saves the cache. Those saves
      // leave every query out; otherwise they would write the rest back after the copy is gone.
      isForgetting = true;
      try {
        queryClient.clear();
      } finally {
        isForgetting = false;
      }
      await workoutDraft.write(null);
      await storage.removeItem(SAVED_DATA_KEY).catch(() => undefined);
    },
  };
}
