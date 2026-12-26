import { onlineManager } from "@tanstack/react-query";
import {
  isAlreadyGone,
  OFFLINE_WRITE_KEY,
  offlineWriteOptions,
  sendOrQueue,
  shouldRetryOfflineWrite,
  wasQueuedWhileOffline,
} from "@/lib/offline-writes";

const PROBLEM = { status: 400, title: "Bad Request" };

afterEach(() => {
  onlineManager.setOnline(true);
});

describe("offlineWriteOptions", () => {
  it("waits for a connection and sends saves one at a time, under a findable key", () => {
    const options = offlineWriteOptions({
      name: "createThing",
      send: () => Promise.resolve("sent"),
      refresh: () => Promise.resolve(),
    });

    expect(options).toMatchObject({
      mutationKey: [OFFLINE_WRITE_KEY, "createThing"],
      networkMode: "online",
      scope: { id: OFFLINE_WRITE_KEY },
      retry: shouldRetryOfflineWrite,
    });
  });
});

describe("isAlreadyGone", () => {
  it("counts a delete answered 'not found' as done, and nothing else", () => {
    expect(isAlreadyGone(new Response(null, { status: 404 }))).toBe(true);
    expect(isAlreadyGone(new Response(null, { status: 403 }))).toBe(false);
  });
});

describe("shouldRetryOfflineWrite", () => {
  it("retries a dropped connection a few times, but never the server's answer", () => {
    expect(shouldRetryOfflineWrite(0, new TypeError("Network request failed"))).toBe(true);
    expect(shouldRetryOfflineWrite(3, new TypeError("Network request failed"))).toBe(false);
    expect(shouldRetryOfflineWrite(0, PROBLEM)).toBe(false);
  });
});

describe("wasQueuedWhileOffline", () => {
  it("is true only for variables marked as queued", () => {
    expect(wasQueuedWhileOffline({ body: {}, queuedWhileOffline: true })).toBe(true);
    expect(wasQueuedWhileOffline({ body: {} })).toBe(false);
    expect(wasQueuedWhileOffline(undefined)).toBe(false);
  });
});

describe("sendOrQueue", () => {
  function fakeMutation() {
    return { mutate: jest.fn(), reset: jest.fn() };
  }

  it("sends online and leaves closing the form to the server's answer", () => {
    const mutation = fakeMutation();
    const onDone = jest.fn();
    const onError = jest.fn();

    sendOrQueue(mutation, { body: { title: "Run" } }, { onDone, onError });

    expect(mutation.mutate).toHaveBeenCalledWith(
      { body: { title: "Run" } },
      { onSuccess: onDone, onError },
    );
    expect(mutation.reset).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });

  it("offline, queues the save, detaches it from the form and lets the form close", () => {
    onlineManager.setOnline(false);
    const mutation = fakeMutation();
    const onDone = jest.fn();

    sendOrQueue(mutation, { body: { title: "Run" } }, { onDone });

    expect(mutation.mutate).toHaveBeenCalledWith(
      { body: { title: "Run" }, queuedWhileOffline: true },
      {},
    );
    expect(mutation.reset).toHaveBeenCalledTimes(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
