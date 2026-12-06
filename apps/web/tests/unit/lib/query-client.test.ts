import { MutationObserver, onlineManager } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createQueryClient, syncOnlineStateWithBrowser } from "@/lib/query-client";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("syncOnlineStateWithBrowser", () => {
  it("starts offline when the app opens without a connection", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);

    syncOnlineStateWithBrowser();

    expect(onlineManager.isOnline()).toBe(false);
  });

  it("starts online when the browser has a connection", () => {
    onlineManager.setOnline(false);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);

    syncOnlineStateWithBrowser();

    expect(onlineManager.isOnline()).toBe(true);
  });
});

describe("createQueryClient", () => {
  it("sends a change at once even offline, so it fails visibly instead of waiting silently", async () => {
    onlineManager.setOnline(false);
    const mutationFn = vi.fn(() => Promise.reject(new TypeError("Failed to fetch")));
    const observer = new MutationObserver(createQueryClient(), { mutationFn });

    await expect(observer.mutate()).rejects.toThrow("Failed to fetch");
    expect(mutationFn).toHaveBeenCalledOnce();
  });
});
