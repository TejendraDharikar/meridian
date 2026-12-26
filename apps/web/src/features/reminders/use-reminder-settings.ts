"use client";

import { useMemo, useSyncExternalStore } from "react";
import {
  deviceStorage,
  REMINDERS_STORAGE_KEY,
  subscribeToDeviceStorage,
} from "@/lib/device-storage";
import { readReminderSettings, type ReminderSettings } from "./reminder-settings";

/** The saved text, because React compares snapshots and parsing makes a new object each time. */
function readSavedText(): string | null {
  try {
    return deviceStorage()?.getItem(REMINDERS_STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
}

/** The settings, up to date with changes made here or in another tab. */
export function useReminderSettings(): ReminderSettings {
  const savedText = useSyncExternalStore(subscribeToDeviceStorage, readSavedText, () => null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the text says when to read again
  return useMemo(() => readReminderSettings(), [savedText]);
}
