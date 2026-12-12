import { onlineManager } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";
import {
  isAlreadyGone,
  isNetworkError,
  OFFLINE_WRITE_KEY,
  offlineWriteOptions,
  sendOrQueue,
  shouldRetryOfflineWrite,
} from "@/lib/offline-writes";

const PROBLEM = { status: 400, title: "Bad Request" };

describe("offlineWriteOptions", () => {
  const options = offlineWriteOptions({
    name: "createThing",
    send: () => Promise.resolve("sent"),
    refresh: () => Promise.resolve(),
  });

  it("waits for a connection and sends saves one at a time, under a findable key", () => {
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
    expect(shouldRetryOfflineWrite(0, new TypeError("Failed to fetch"))).toBe(true);
    expect(shouldRetryOfflineWrite(3, new TypeError("Failed to fetch"))).toBe(false);
    expect(shouldRetryOfflineWrite(0, PROBLEM)).toBe(false);
  });
});

describe("isNetworkError", () => {
  it("is true only for a request that never reached the server", () => {
    expect(isNetworkError(new TypeError("Failed to fetch"))).toBe(true);
    expect(isNetworkError(PROBLEM)).toBe(false);
  });
});

describe("sendOrQueue", () => {
  function fakeMutation() {
    return { mutate: vi.fn(), reset: vi.fn() };
  }

  it("sends online and leaves closing the form to the server's answer", () => {
    const mutation = fakeMutation();
    const onDone = vi.fn();
    const onError = vi.fn();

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
    const onDone = vi.fn();

    sendOrQueue(mutation, { body: { title: "Run" } }, { onDone });

    expect(mutation.mutate).toHaveBeenCalledWith(
      { body: { title: "Run" }, queuedWhileOffline: true },
      {},
    );
    expect(mutation.reset).toHaveBeenCalledOnce();
    expect(onDone).toHaveBeenCalledOnce();
  });
});
