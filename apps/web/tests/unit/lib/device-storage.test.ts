import { afterEach, describe, expect, it, vi } from "vitest";
import { readDeviceValue, subscribeToDeviceStorage, writeDeviceValue } from "@/lib/device-storage";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("device storage", () => {
  it("tells listeners about changes here and in other tabs, until they stop", () => {
    const onChange = vi.fn();
    const stop = subscribeToDeviceStorage(onChange);

    writeDeviceValue("a", { one: 1 });
    expect(readDeviceValue("a")).toEqual({ one: 1 });
    window.dispatchEvent(new StorageEvent("storage", { key: "a" }));
    expect(onChange).toHaveBeenCalledTimes(2);

    stop();
    writeDeviceValue("a", null);
    expect(readDeviceValue("a")).toBeNull();
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it("carries on when storage is full", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });

    expect(() => {
      writeDeviceValue("a", { one: 1 });
    }).not.toThrow();
    expect(readDeviceValue("a")).toBeNull();
  });
});
