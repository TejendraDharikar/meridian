"use client";

import { useSyncExternalStore } from "react";
import { readDeviceDraft } from "@/lib/device-drafts";
import { subscribeToDeviceStorage } from "@/lib/device-storage";
import { parseDraft, workoutDraftName } from "./workout-draft";

/** When the current rest is over, or null when not resting. Follows the workout from any screen. */
export function useRestEndsAt(userId: string): number | null {
  const readRestEndsAt = () =>
    parseDraft(readDeviceDraft(workoutDraftName(userId)))?.restEndsAt ?? null;
  return useSyncExternalStore(subscribeToDeviceStorage, readRestEndsAt, () => null);
}
