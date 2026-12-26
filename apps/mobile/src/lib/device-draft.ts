import type { DeviceStorage } from "./saved-data";

export const DEVICE_DRAFT_KEY = "meridian.workout-draft";

/**
 * The workout in progress, kept on the phone (ADR 0030). Unlike the query cache it is written at
 * once and does not expire, so closing the app between sets loses nothing.
 */
export interface DeviceDraft {
  /** The saved draft as parsed JSON for the caller to check, or null when there is none. */
  read: () => Promise<unknown>;
  /** Saves the draft; null removes it. */
  write: (draft: object | null) => Promise<void>;
}

export function createDeviceDraft(storage: DeviceStorage): DeviceDraft {
  // One write at a time, so an older one never lands after a newer one.
  let lastWrite = Promise.resolve();
  return {
    async read() {
      try {
        const draft: unknown = JSON.parse((await storage.getItem(DEVICE_DRAFT_KEY)) ?? "null");
        return draft;
      } catch {
        return null;
      }
    },
    write(draft) {
      const save = () =>
        draft === null
          ? storage.removeItem(DEVICE_DRAFT_KEY)
          : storage.setItem(DEVICE_DRAFT_KEY, JSON.stringify(draft));
      // Storage may be full. The draft still works until the app is closed.
      lastWrite = lastWrite.then(save).catch(() => undefined);
      return lastWrite;
    },
  };
}
