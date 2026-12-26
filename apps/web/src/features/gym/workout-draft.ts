import { v7 as uuidv7 } from "uuid";
import { z } from "zod";
import type { CalendarDate } from "@/lib/calendar-date";
import type { Exercise, Workout, WorkoutDetails, WorkoutTemplate } from "./types";
import { parseSetFields, type SetFields, toSetFields } from "./units";

const MS_PER_MINUTE = 60_000;
const MS_PER_SECOND = 1000;
const MINUTES_PER_DAY = 1440;
const DEFAULT_SET_COUNT = 3;
export const DEFAULT_REST_SECONDS = 90;
export const MAX_SETS_PER_EXERCISE = 50;
export const MAX_EXERCISES = 30;
export const MAX_WORKOUT_NAME_LENGTH = 80;
export const MAX_NOTES_LENGTH = 1000;
export const DEFAULT_WORKOUT_NAME = "Workout";

const draftSetSchema = z.object({
  key: z.string(),
  amount: z.string(),
  load: z.string(),
  isDone: z.boolean(),
});

const draftSchema = z.object({
  /** The device-made id a new workout is saved with, or the id of the one being edited. */
  id: z.string(),
  isEditing: z.boolean(),
  startedAt: z.number(),
  date: z.string(),
  name: z.string(),
  notes: z.string(),
  /** Typed minutes; blank uses the time since the start. */
  minutes: z.string(),
  restSeconds: z.number(),
  /** When the current rest is over, or null when not resting. */
  restEndsAt: z.number().nullable(),
  exercises: z.array(z.object({ exerciseId: z.string(), sets: z.array(draftSetSchema) })),
});

export type DraftSet = z.infer<typeof draftSetSchema>;
/** A workout being logged or edited. Every change returns a new draft. */
export type WorkoutDraft = z.infer<typeof draftSchema>;
export type DraftExercise = WorkoutDraft["exercises"][number];

/** The name each user's draft is saved under on this device. */
export function workoutDraftName(userId: string): string {
  return `workout-${userId}`;
}

/** The saved draft, or null when there is none or it was saved by an older version of the app. */
export function parseDraft(saved: unknown): WorkoutDraft | null {
  const result = draftSchema.safeParse(saved);
  return result.success ? result.data : null;
}

function blankSet(): DraftSet {
  return { key: uuidv7(), amount: "", load: "", isDone: false };
}

function blankSets(count: number): DraftSet[] {
  return Array.from({ length: count }, blankSet);
}

export function startDraft(
  today: CalendarDate,
  now: number,
  template?: WorkoutTemplate,
): WorkoutDraft {
  return {
    id: uuidv7(),
    isEditing: false,
    startedAt: now,
    date: today,
    name: template?.name ?? DEFAULT_WORKOUT_NAME,
    notes: "",
    minutes: "",
    restSeconds: DEFAULT_REST_SECONDS,
    restEndsAt: null,
    exercises: (template?.exercises ?? []).map(({ exerciseId, setCount }) => ({
      exerciseId,
      sets: blankSets(setCount),
    })),
  };
}

export function draftFromWorkout(
  workout: Workout,
  exerciseById: ReadonlyMap<string, Exercise>,
  now: number,
): WorkoutDraft {
  return {
    id: workout.id,
    isEditing: true,
    startedAt: now,
    date: workout.date,
    name: workout.name,
    notes: workout.notes ?? "",
    minutes: String(workout.minutes),
    restSeconds: DEFAULT_REST_SECONDS,
    restEndsAt: null,
    exercises: workout.exercises.map(({ exerciseId, sets }) => ({
      exerciseId,
      sets: sets.map((set) => ({
        key: uuidv7(),
        isDone: true,
        ...toSetFields(set, exerciseById.get(exerciseId)?.kind ?? "STRENGTH"),
      })),
    })),
  };
}

function withSets(
  draft: WorkoutDraft,
  exerciseId: string,
  change: (sets: DraftSet[]) => DraftSet[],
): WorkoutDraft {
  return {
    ...draft,
    exercises: draft.exercises.map((exercise) =>
      exercise.exerciseId === exerciseId ? { ...exercise, sets: change(exercise.sets) } : exercise,
    ),
  };
}

export function addExercise(draft: WorkoutDraft, exerciseId: string): WorkoutDraft {
  const isListed = draft.exercises.some((exercise) => exercise.exerciseId === exerciseId);
  if (isListed || draft.exercises.length >= MAX_EXERCISES) return draft;
  return {
    ...draft,
    exercises: [...draft.exercises, { exerciseId, sets: blankSets(DEFAULT_SET_COUNT) }],
  };
}

export function removeExercise(draft: WorkoutDraft, exerciseId: string): WorkoutDraft {
  return {
    ...draft,
    exercises: draft.exercises.filter((exercise) => exercise.exerciseId !== exerciseId),
  };
}

export function addSet(draft: WorkoutDraft, exerciseId: string): WorkoutDraft {
  return withSets(draft, exerciseId, (sets) =>
    sets.length >= MAX_SETS_PER_EXERCISE ? sets : [...sets, blankSet()],
  );
}

export function removeSet(draft: WorkoutDraft, exerciseId: string, key: string): WorkoutDraft {
  return withSets(draft, exerciseId, (sets) => sets.filter((set) => set.key !== key));
}

export function changeSet(
  draft: WorkoutDraft,
  exerciseId: string,
  key: string,
  changes: Partial<Omit<DraftSet, "key">>,
): WorkoutDraft {
  return withSets(draft, exerciseId, (sets) =>
    sets.map((set) => (set.key === key ? { ...set, ...changes } : set)),
  );
}

export function startRest(draft: WorkoutDraft, now: number): WorkoutDraft {
  return { ...draft, restEndsAt: now + draft.restSeconds * MS_PER_SECOND };
}

/** What a set would be if ticked now: typed text first, then the suggestion for blank fields. */
export function filledFields(set: SetFields, suggestion: SetFields | undefined): SetFields {
  return {
    amount: set.amount.trim() === "" ? (suggestion?.amount ?? "") : set.amount,
    load: set.load.trim() === "" ? (suggestion?.load ?? "") : set.load,
  };
}

/**
 * What to suggest for each set: what was typed in the set above in this workout, else the same
 * set last time (or last time's final set, when this workout has more).
 */
export function suggestSets(
  sets: readonly DraftSet[],
  lastTime: readonly SetFields[],
): (SetFields | undefined)[] {
  let above: SetFields | undefined;
  return sets.map((set, index) => {
    const suggestion = above ?? lastTime[index] ?? lastTime.at(-1);
    if (set.isDone) above = { amount: set.amount, load: set.load };
    return suggestion;
  });
}

/** Whole minutes since the start, at least one and at most a day. */
export function elapsedMinutes(draft: WorkoutDraft, now: number): number {
  const minutes = Math.round((now - draft.startedAt) / MS_PER_MINUTE);
  return Math.min(Math.max(minutes, 1), MINUTES_PER_DAY);
}

export function countDoneSets(draft: WorkoutDraft): number {
  return draft.exercises.flatMap(({ sets }) => sets).filter((set) => set.isDone).length;
}

/** True when a ticked set was edited into something that cannot be saved. */
export function hasInvalidDoneSet(
  draft: WorkoutDraft,
  exerciseById: ReadonlyMap<string, Exercise>,
): boolean {
  return draft.exercises.some(({ exerciseId, sets }) => {
    const kind = exerciseById.get(exerciseId)?.kind;
    return kind !== undefined && sets.some((set) => set.isDone && !parseSetFields(set, kind));
  });
}

/** The typed minutes, the elapsed time when blank, or null when what was typed is not valid. */
export function draftMinutes(draft: WorkoutDraft, now: number): number | null {
  if (draft.minutes.trim() === "") return elapsedMinutes(draft, now);
  const minutes = Number(draft.minutes);
  return Number.isInteger(minutes) && minutes >= 0 && minutes <= MINUTES_PER_DAY ? minutes : null;
}

/** What to save: ticked sets only, and only exercises that have one. */
export function toWorkoutDetails(
  draft: WorkoutDraft,
  exerciseById: ReadonlyMap<string, Exercise>,
  minutes: number,
): WorkoutDetails {
  const exercises = draft.exercises.flatMap(({ exerciseId, sets }) => {
    const kind = exerciseById.get(exerciseId)?.kind;
    if (!kind) return [];
    const doneSets = sets
      .filter((set) => set.isDone)
      .map((set) => parseSetFields(set, kind))
      .filter((set) => set !== null);
    return doneSets.length === 0 ? [] : [{ exerciseId, sets: doneSets }];
  });
  return {
    date: draft.date,
    name: draft.name.trim() || DEFAULT_WORKOUT_NAME,
    minutes,
    notes: draft.notes.trim() || null,
    exercises,
  };
}
