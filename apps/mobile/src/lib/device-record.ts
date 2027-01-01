import type { DeviceStorage } from "./saved-data";

/** The workout in progress (ADR 0030). */
export const WORKOUT_DRAFT_KEY = "meridian.workout-draft";
/** Which reminders are on (ADR 0034). */
export const REMINDERS_KEY = "meridian.reminders";
/** The week whose review was closed (ADR 0037). */
export const CLOSED_REVIEW_KEY = "meridian.closed-review";
/** Whether Money is locked (ADR 0046). */
export const MONEY_LOCK_KEY = "meridian.money-lock";

/**
 * One small thing kept on the phone. Unlike the query cache it is written at once and does not
 * expire, so closing the app right after a change loses nothing.
 */
export interface DeviceRecord {
  /** The saved record as parsed JSON for the caller to check, or null when there is none. */
  read: () => Promise<unknown>;
  /** Saves the record; null removes it. */
  write: (record: object | null) => Promise<void>;
}

export function createDeviceRecord(storage: DeviceStorage, key: string): DeviceRecord {
  // One write at a time, so an older one never lands after a newer one.
  let lastWrite = Promise.resolve();
  return {
    async read() {
      await lastWrite;
      try {
        const record: unknown = JSON.parse((await storage.getItem(key)) ?? "null");
        return record;
      } catch {
        return null;
      }
    },
    write(record) {
      const save = () =>
        record === null ? storage.removeItem(key) : storage.setItem(key, JSON.stringify(record));
      // Storage may be full. The record still works until the app is closed.
      lastWrite = lastWrite.then(save).catch(() => undefined);
      return lastWrite;
    },
  };
}
