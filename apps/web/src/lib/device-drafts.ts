/**
 * Unfinished work kept on this device, such as a workout in progress (ADR 0030). Unlike the query
 * cache it is written at once, so closing the browser loses nothing. Logging out removes it.
 */
const KEY_PREFIX = "meridian-draft-";

/** This browser's local storage, or undefined on the server and where storage is blocked. */
function deviceStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

function draftKeys(storage: Storage): string[] {
  return Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter(
    (key): key is string => key?.startsWith(KEY_PREFIX) ?? false,
  );
}

/** The saved draft as parsed JSON for the caller to check, or null when there is none. */
export function readDeviceDraft(name: string): unknown {
  try {
    return JSON.parse(deviceStorage()?.getItem(KEY_PREFIX + name) ?? "null");
  } catch {
    return null;
  }
}

/** Saves a draft; null removes it. */
export function writeDeviceDraft(name: string, draft: object | null): void {
  try {
    if (draft === null) deviceStorage()?.removeItem(KEY_PREFIX + name);
    else deviceStorage()?.setItem(KEY_PREFIX + name, JSON.stringify(draft));
  } catch {
    // Storage is blocked or full. The draft still works until the page is closed.
  }
}

export function countDeviceDrafts(): number {
  const storage = deviceStorage();
  return storage ? draftKeys(storage).length : 0;
}

export function forgetDeviceDrafts(): void {
  const storage = deviceStorage();
  if (!storage) return;
  for (const key of draftKeys(storage)) storage.removeItem(key);
}
