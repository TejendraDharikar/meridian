import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { persistQueryClientSubscribe } from "@tanstack/react-query-persist-client";
import { afterEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { offlineWriteOptions, type OfflineWriteVariables } from "@/lib/offline-writes";
import { createQueryClient } from "@/lib/query-client";
import {
  createSavedDataOptions,
  forgetSavedData,
  markRestoredDataOutOfDate,
  saveWhenLeaving,
} from "@/lib/saved-data";
import { savedClient, saveDataOnDevice, savedDataOnDevice } from "@tests/support/saved-data";

const ACTIVITIES_KEY = ["get", "/v1/activities"];
const PLANS_KEY = ["get", "/v1/plans"];
const FORGOTTEN_DATA = /Morning run|Renew passport/;
// Well past the save throttle, so the next save runs at once instead of waiting.
const LONG_AFTER_THE_LAST_SAVE_MS = 60_000;

function blockStorage() {
  vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
    throw new DOMException("Storage is blocked", "SecurityError");
  });
}

/** A query client whose cache is saved on this device the way the app saves it. */
function clientSavedOnDevice(): QueryClient {
  const queryClient = new QueryClient();
  onTestFinished(persistQueryClientSubscribe({ ...createSavedDataOptions(), queryClient }));
  return queryClient;
}

/** Fills the cache with the data that forgetSavedData must leave nowhere. */
function addDataToForget(queryClient: QueryClient): void {
  queryClient.setQueryData(ACTIVITIES_KEY, [{ title: "Morning run" }]);
  queryClient.setQueryData(PLANS_KEY, [{ title: "Renew passport" }]);
}

/** Records what is written to this device's storage from now on. */
function watchStorageWrites(): () => string {
  const setItem = vi.spyOn(Storage.prototype, "setItem");
  return () => setItem.mock.calls.map(([, value]) => value).join("\n");
}

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("createSavedDataOptions", () => {
  it("keeps the cache in this browser's storage and reads it back", async () => {
    const client = savedClient();

    await createSavedDataOptions().persister.persistClient(client);

    expect(localStorage.length).toBe(1);
    expect(await createSavedDataOptions().persister.restoreClient()).toEqual(client);
  });

  it("saves nothing and restores nothing where storage is blocked", async () => {
    blockStorage();
    const { persister } = createSavedDataOptions();

    expect(() => persister.persistClient(savedClient())).not.toThrow();
    expect(await persister.restoreClient()).toBeUndefined();
  });
});

describe("saveWhenLeaving", () => {
  it("saves the cache the moment the page is left, without waiting for the throttle", async () => {
    const queryClient = new QueryClient();
    saveWhenLeaving(queryClient);
    queryClient.setQueryData(ACTIVITIES_KEY, [{ title: "Stretch" }]);

    window.dispatchEvent(new Event("pagehide"));

    const restored = await createSavedDataOptions().persister.restoreClient();
    expect(restored?.clientState.queries.map((query) => query.state.data)).toEqual([
      [{ title: "Stretch" }],
    ]);
  });

  it("saves only for the client it was last called with", () => {
    saveWhenLeaving(new QueryClient());
    const queryClient = new QueryClient();
    saveWhenLeaving(queryClient);
    queryClient.setQueryData(ACTIVITIES_KEY, [{ title: "Stretch" }]);
    const writes = watchStorageWrites();

    window.dispatchEvent(new Event("pagehide"));

    expect(writes().split("\n")).toHaveLength(1);
    expect(writes()).toContain("Stretch");
  });

  it("keeps a waiting save that is being sent, so the next visit sends it again", async () => {
    const queryClient = new QueryClient();
    saveWhenLeaving(queryClient);
    const neverAnswered = new Promise<never>(() => undefined);
    void queryClient
      .getMutationCache()
      .build(
        queryClient,
        offlineWriteOptions<OfflineWriteVariables & { title: string }, never>({
          name: "createThing",
          send: () => neverAnswered,
          refresh: () => Promise.resolve(),
        }),
      )
      .execute({ title: "Stretch" });
    void queryClient
      .getMutationCache()
      .build(queryClient, { mutationFn: () => neverAnswered })
      .execute({ title: "Not a waiting save" });

    window.dispatchEvent(new Event("pagehide"));

    const restored = await createSavedDataOptions().persister.restoreClient();
    expect(restored?.clientState.mutations.map((mutation) => mutation.state)).toEqual([
      expect.objectContaining({
        status: "pending",
        isPaused: true,
        variables: { title: "Stretch" },
      }),
    ]);
  });

  it("does not fail where storage is blocked", () => {
    saveWhenLeaving(new QueryClient());
    blockStorage();

    expect(() => window.dispatchEvent(new Event("pagehide"))).not.toThrow();
  });
});

describe("markRestoredDataOutOfDate", () => {
  it("makes a screen fetch restored data again, however recently it was saved", async () => {
    const queryClient = createQueryClient();
    queryClient.setQueryData(ACTIVITIES_KEY, [{ title: "Morning run" }]);
    const queryFn = vi.fn(() => Promise.resolve([]));

    markRestoredDataOutOfDate(queryClient);
    const screen = new QueryObserver(queryClient, { queryKey: ACTIVITIES_KEY, queryFn });
    onTestFinished(screen.subscribe(() => undefined));

    await vi.waitFor(() => {
      expect(queryFn).toHaveBeenCalledOnce();
    });
  });
});

describe("forgetSavedData", () => {
  it("drops the cache and the device's copy, so the next person sees neither", async () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(ACTIVITIES_KEY, [{ title: "Morning run" }]);
    await saveDataOnDevice();

    forgetSavedData(queryClient);

    expect(queryClient.getQueryData(ACTIVITIES_KEY)).toBeUndefined();
    expect(await savedDataOnDevice()).toBeUndefined();
  });

  it("writes nothing of the cache back, even from the saves that clearing it makes", async () => {
    vi.useFakeTimers();
    const queryClient = clientSavedOnDevice();
    addDataToForget(queryClient);
    await vi.advanceTimersByTimeAsync(LONG_AFTER_THE_LAST_SAVE_MS);
    const writes = watchStorageWrites();

    forgetSavedData(queryClient);
    await vi.runAllTimersAsync();

    expect(writes()).not.toMatch(FORGOTTEN_DATA);
  });

  it("writes nothing of the cache back from a save waiting for the throttle", async () => {
    vi.useFakeTimers();
    const queryClient = clientSavedOnDevice();
    addDataToForget(queryClient);
    // Saving started at once and finishes here; the save holding all of the data waits a second.
    await vi.advanceTimersByTimeAsync(0);
    const writes = watchStorageWrites();

    forgetSavedData(queryClient);
    await vi.runAllTimersAsync();

    expect(writes()).not.toMatch(FORGOTTEN_DATA);
  });

  it("still drops the cache where storage is blocked", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(ACTIVITIES_KEY, [{ title: "Morning run" }]);
    blockStorage();

    expect(() => {
      forgetSavedData(queryClient);
    }).not.toThrow();
    expect(queryClient.getQueryData(ACTIVITIES_KEY)).toBeUndefined();
  });
});
