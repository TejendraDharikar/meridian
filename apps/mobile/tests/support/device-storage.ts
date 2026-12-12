import type { DeviceStorage } from "@/lib/saved-data";

/** AsyncStorage in memory, so a test can "restart" the app on the same saved data. */
export function createFakeDeviceStorage() {
  const items = new Map<string, string>();
  const storage: DeviceStorage = {
    getItem: (key) => Promise.resolve(items.get(key) ?? null),
    setItem: (key, value) => {
      items.set(key, value);
      return Promise.resolve();
    },
    removeItem: (key) => {
      items.delete(key);
      return Promise.resolve();
    },
  };
  return { storage, items };
}

export type FakeDeviceStorage = ReturnType<typeof createFakeDeviceStorage>;
