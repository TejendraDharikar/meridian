import { useEffect, useRef, useState } from "react";
import { useServices } from "@/lib/services";
import { parseDraft, type WorkoutDraft } from "./workout-draft";

export type ChangeDraft = (change: (draft: WorkoutDraft) => WorkoutDraft) => void;

interface WorkoutDraftState {
  /** Null when there is none; undefined while the phone is still reading it. */
  draft: WorkoutDraft | null | undefined;
  save: (draft: WorkoutDraft | null) => void;
  change: ChangeDraft;
}

/**
 * The workout in progress, saved on the phone after every change so that closing the app between
 * sets loses nothing.
 */
export function useWorkoutDraft(): WorkoutDraftState {
  const { workoutDraft } = useServices();
  const [draft, setDraft] = useState<WorkoutDraft | null>();
  // The newest draft, so two changes in one moment build on each other.
  const latest = useRef<WorkoutDraft | null>(null);

  useEffect(() => {
    let isCurrent = true;
    void workoutDraft.read().then((saved) => {
      if (!isCurrent) return;
      latest.current = parseDraft(saved);
      setDraft(latest.current);
    });
    return () => {
      isCurrent = false;
    };
  }, [workoutDraft]);

  const save = (next: WorkoutDraft | null) => {
    latest.current = next;
    setDraft(next);
    void workoutDraft.write(next);
  };
  const change: ChangeDraft = (apply) => {
    if (latest.current) save(apply(latest.current));
  };
  return { draft, save, change };
}
