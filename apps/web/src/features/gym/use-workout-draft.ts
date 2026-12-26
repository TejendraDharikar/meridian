"use client";

import { useState } from "react";
import { readDeviceDraft, writeDeviceDraft } from "@/lib/device-drafts";
import { parseDraft, type WorkoutDraft, workoutDraftName } from "./workout-draft";

export type ChangeDraft = (change: (draft: WorkoutDraft) => WorkoutDraft) => void;

/**
 * The workout in progress, saved on this device after every change so that closing the browser
 * between sets loses nothing. Use it only once the user has loaded: it reads the device.
 */
export function useWorkoutDraft(userId: string) {
  const name = workoutDraftName(userId);
  const [draft, setDraft] = useState(() => parseDraft(readDeviceDraft(name)));

  const save = (next: WorkoutDraft | null) => {
    writeDeviceDraft(name, next);
    setDraft(next);
  };
  const change: ChangeDraft = (apply) => {
    if (draft) save(apply(draft));
  };
  return { draft, save, change };
}
