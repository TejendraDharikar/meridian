/**
 * Small values kept in this browser's local storage. Reading and writing never throw: where
 * storage is blocked or full, nothing is kept and the app works as if nothing was saved.
 */

/** The reminder settings (ADR 0035). Here, so that logging out can remove them with the rest. */
export const REMINDERS_STORAGE_KEY = "meridian-reminders";

/** The week whose review was closed (ADR 0037). */
export const CLOSED_REVIEW_STORAGE_KEY = "meridian-closed-review";

/** Fired in this tab when a value changes; `storage` only fires in other tabs. */
const CHANGE_EVENT = "meridian-device-storage-change";

/** This browser's local storage, or undefined on the server and where storage is blocked. */
export function deviceStorage(): Storage | undefined {
  try {
    return typeof window === "undefined" ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/** The saved value as parsed JSON for the caller to check, or null when there is none. */
export function readDeviceValue(key: string): unknown {
  try {
    return JSON.parse(deviceStorage()?.getItem(key) ?? "null");
  } catch {
    return null;
  }
}

/** Saves a value; null removes it. */
export function writeDeviceValue(key: string, value: object | null): void {
  try {
    if (value === null) deviceStorage()?.removeItem(key);
    else deviceStorage()?.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is blocked or full. What is on the screen still works until the page is closed.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** Calls back after every change, made in this tab or another. Returns how to stop. */
export function subscribeToDeviceStorage(onChange: () => void): () => void {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}
