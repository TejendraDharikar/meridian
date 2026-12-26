"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TextAreaField } from "@/components/ui/text-area-field";
import { TextField } from "@/components/ui/text-field";
import { type CalendarDate, isCalendarDate } from "@/lib/calendar-date";
import { formatMinutes } from "@/lib/duration";
import { getProblemMessage } from "@/lib/problem";
import { useNow } from "@/lib/use-now";
import { useCreateWorkout, useReplaceWorkout } from "../api/use-gym";
import type { Exercise, WorkoutDetails } from "../types";
import type { ChangeDraft } from "../use-workout-draft";
import {
  addExercise,
  countDoneSets,
  draftMinutes,
  elapsedMinutes,
  hasInvalidDoneSet,
  MAX_NOTES_LENGTH,
  MAX_WORKOUT_NAME_LENGTH,
  toWorkoutDetails,
  type WorkoutDraft,
} from "../workout-draft";
import { DraftExerciseCard } from "./draft-exercise-card";
import { ExercisePicker } from "./exercise-picker";
import { RestTimer } from "./rest-timer";

interface WorkoutEditorProps {
  draft: WorkoutDraft;
  exercises: readonly Exercise[];
  today: CalendarDate;
  onChange: ChangeDraft;
  /** Called just before saving, while the records are still the old ones. */
  onSaving: (workout: WorkoutDetails) => void;
  onSaved: () => void;
  onDiscard: () => void;
}

/** Why the draft cannot be saved yet, or null when it can. */
function findProblem(
  draft: WorkoutDraft,
  exerciseById: ReadonlyMap<string, Exercise>,
  today: CalendarDate,
  now: number,
): string | null {
  if (countDoneSets(draft) === 0) return "Tick at least one set first.";
  if (hasInvalidDoneSet(draft, exerciseById)) return "Fix the sets marked in red first.";
  if (!isCalendarDate(draft.date) || draft.date > today) return "Choose today or an earlier day.";
  if (draftMinutes(draft, now) === null) return "Enter the minutes as a whole number.";
  return null;
}

function Elapsed({ draft }: Readonly<{ draft: WorkoutDraft }>) {
  return <>{formatMinutes(elapsedMinutes(draft, useNow()))}</>;
}

function DiscardButton({
  isEditing,
  onDiscard,
}: Readonly<{ isEditing: boolean; onDiscard: () => void }>) {
  const [isConfirming, setIsConfirming] = useState(false);
  if (isEditing) {
    return (
      <Button variant="secondary" onClick={onDiscard}>
        Cancel
      </Button>
    );
  }
  if (!isConfirming) {
    return (
      <Button
        variant="secondary"
        onClick={() => {
          setIsConfirming(true);
        }}
      >
        Discard
      </Button>
    );
  }
  return (
    <div role="group" aria-label="Discard this workout?" className="flex flex-wrap gap-2">
      <Button variant="danger" onClick={onDiscard}>
        Discard workout
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          setIsConfirming(false);
        }}
      >
        Keep going
      </Button>
    </div>
  );
}

/** The workout in progress, or a saved one being edited. */
export function WorkoutEditor(props: WorkoutEditorProps) {
  const { draft, exercises, today, onChange, onSaving, onSaved, onDiscard } = props;
  const createWorkout = useCreateWorkout();
  const replaceWorkout = useReplaceWorkout();
  const save = draft.isEditing ? replaceWorkout : createWorkout;
  const [problem, setProblem] = useState<string | null>(null);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const setField = (changes: Partial<WorkoutDraft>) => {
    onChange((current) => ({ ...current, ...changes }));
  };

  const finish = () => {
    const now = Date.now();
    const found = findProblem(draft, exerciseById, today, now);
    setProblem(found);
    if (found) return;
    const body = toWorkoutDetails(draft, exerciseById, draftMinutes(draft, now) ?? 0);
    onSaving(body);
    if (draft.isEditing) {
      replaceWorkout.mutate(
        { params: { path: { workoutId: draft.id } }, body },
        { onSuccess: onSaved },
      );
    } else {
      createWorkout.mutate({ body: { id: draft.id, ...body } }, { onSuccess: onSaved });
    }
  };

  return (
    <section
      aria-labelledby="workout-editor-heading"
      // While resting there is room below for the timer, which would cover the buttons.
      className={`flex flex-col gap-4 rounded-3xl bg-surface p-4 shadow-sm ring-2 ring-accent motion-safe:animate-rise-in sm:p-6 ${draft.restEndsAt === null ? "" : "mb-24"}`}
    >
      <div>
        <h2 id="workout-editor-heading" className="font-display text-xl font-bold">
          {draft.isEditing ? "Edit workout" : "Workout in progress"}
        </h2>
        {draft.isEditing ? null : (
          <p className="text-sm text-ink/75">
            <Elapsed draft={draft} /> · {countDoneSets(draft)} sets done · kept on this device
          </p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Workout name"
          maxLength={MAX_WORKOUT_NAME_LENGTH}
          value={draft.name}
          onChange={(event) => {
            setField({ name: event.target.value });
          }}
        />
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label="Day"
            type="date"
            max={today}
            value={draft.date}
            onChange={(event) => {
              setField({ date: event.target.value });
            }}
          />
          <TextField
            label="Minutes"
            inputMode="numeric"
            placeholder={draft.isEditing ? "" : "Auto"}
            value={draft.minutes}
            onChange={(event) => {
              setField({ minutes: event.target.value });
            }}
          />
        </div>
      </div>
      {draft.isEditing ? null : <RestTimer draft={draft} onChange={onChange} />}
      {draft.exercises.map((planned) => {
        const { exerciseId } = planned;
        const exercise = exerciseById.get(exerciseId);
        // Missing only when it was deleted on another device meanwhile.
        return exercise ? (
          <DraftExerciseCard
            key={exerciseId}
            exercise={exercise}
            planned={planned}
            timing={draft.timing}
            isEditing={draft.isEditing}
            onChange={onChange}
          />
        ) : null;
      })}
      <ExercisePicker
        exercises={exercises}
        chosenIds={new Set(draft.exercises.map((exercise) => exercise.exerciseId))}
        onPick={(exerciseId) => {
          const added = exerciseById.get(exerciseId);
          if (added) onChange((current) => addExercise(current, added));
        }}
      />
      <TextAreaField
        label="Notes (optional)"
        maxLength={MAX_NOTES_LENGTH}
        value={draft.notes}
        onChange={(event) => {
          setField({ notes: event.target.value });
        }}
      />
      {problem ? <FormAlert>{problem}</FormAlert> : null}
      {save.isError && !problem ? (
        <FormAlert>
          {getProblemMessage(
            save.error,
            "Could not save. Your workout is still on this device, so you can try again.",
          )}
        </FormAlert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button onClick={finish} isPending={save.isPending} pendingLabel="Saving…">
          {draft.isEditing ? "Save changes" : "Finish workout"}
        </Button>
        <DiscardButton isEditing={draft.isEditing} onDiscard={onDiscard} />
      </div>
    </section>
  );
}
