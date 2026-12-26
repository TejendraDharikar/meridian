import { deviceStorage, readDeviceValue, writeDeviceValue } from "./device-storage";

/**
 * Unfinished work kept on this device, such as a workout in progress (ADR 0030). Unlike the query
 * cache it is written at once, so closing the browser loses nothing. Logging out removes it.
 */
const KEY_PREFIX = "meridian-draft-";

function draftKeys(storage: Storage): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => key?.startsWith(KEY_PREFIX) ?? false,
  );
}

/** The saved draft as parsed JSON for the caller to check, or null when there is none. */
export function readDeviceDraft(name: string): unknown {
  return readDeviceValue(KEY_PREFIX + name);
}

/** Saves a draft; null removes it. */
export function writeDeviceDraft(name: string, draft: object | null): void {
  writeDeviceValue(KEY_PREFIX + name, draft);
}

export function countDeviceDrafts(): number {
  const storage = deviceStorage();
  return storage ? draftKeys(storage).length : 0;
}

export function forgetDeviceDrafts(): void {
  const storage = deviceStorage();
  if (!storage) return;
  for (const key of draftKeys(storage)) writeDeviceValue(key, null);
}
