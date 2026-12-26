"use client";

import { formatShortDate } from "@/lib/calendar-date";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { useExerciseProgress } from "../api/use-gym";
import { recordBeatenBy } from "../records";
import type { Exercise, ExerciseProgress } from "../types";
import type { ChangeDraft } from "../use-workout-draft";
import { formatSet, parseSetFields, setFieldLabels, toSetFields } from "../units";
import {
  addSet,
  changeSet,
  type DraftExercise,
  type DraftSet,
  removeExercise,
  removeSet,
  startRest,
  suggestSets,
} from "../workout-draft";
import { SetRow } from "./set-row";

interface DraftExerciseCardProps {
  exercise: Exercise;
  sets: DraftExercise["sets"];
  /** A saved workout being edited: no rest timer, and its own sets are already in the records. */
  isEditing: boolean;
  onChange: ChangeDraft;
}

function lastTimeText({ lastWorkout }: ExerciseProgress, kind: Exercise["kind"]): string {
  if (!lastWorkout) return "First time. Have a good one!";
  const sets = lastWorkout.sets.map((set) => formatSet(set, kind)).join(", ");
  return `Last time (${formatShortDate(lastWorkout.date)}): ${sets}`;
}

/** One exercise in the workout in progress, with last time's sets as suggestions. */
export function DraftExerciseCard({ exercise, sets, isEditing, onChange }: DraftExerciseCardProps) {
  const { id, name, kind } = exercise;
  const progress = useExerciseProgress(id);
  const lastSets = isEditing ? [] : (progress.data?.lastWorkout?.sets ?? []);
  const suggestions = suggestSets(
    sets,
    lastSets.map((set) => toSetFields(set, kind)),
  );
  const labels = setFieldLabels(kind);

  const recordFor = (set: DraftSet) => {
    const parsed = isEditing ? null : parseSetFields(set, kind);
    return parsed ? recordBeatenBy(parsed, kind, progress.data?.records) : null;
  };

  return (
    <article
      aria-label={name}
      className="flex flex-col gap-2 rounded-3xl bg-background p-3 motion-safe:animate-rise-in sm:p-4"
    >
      <div className="flex items-start justify-between gap-2 px-1">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold break-words">{name}</h3>
          {progress.data && !isEditing ? (
            <p className="text-sm text-ink/75">{lastTimeText(progress.data, kind)}</p>
          ) : null}
        </div>
        <button
          type="button"
          className={TEXT_BUTTON_CLASSES}
          aria-label={`Remove ${name}`}
          onClick={() => {
            onChange((draft) => removeExercise(draft, id));
          }}
        >
          Remove
        </button>
      </div>
      <div
        aria-hidden="true"
        className="grid grid-cols-[1.5rem_1fr_1fr_2.75rem_2.75rem] gap-2 px-1 text-center text-xs font-semibold text-ink/75"
      >
        <span>Set</span>
        <span>{labels.amount}</span>
        <span>{labels.load}</span>
      </div>
      <ul aria-label={`${name} sets`} className="flex flex-col gap-1">
        {sets.map((set, index) => (
          <SetRow
            key={set.key}
            exerciseName={name}
            kind={kind}
            number={index + 1}
            set={set}
            suggestion={suggestions[index]}
            record={recordFor(set)}
            onChange={(changes) => {
              onChange((draft) => changeSet(draft, id, set.key, changes));
            }}
            onTick={(fields) => {
              onChange((draft) => {
                if (!fields) return changeSet(draft, id, set.key, { isDone: false });
                const ticked = changeSet(draft, id, set.key, { ...fields, isDone: true });
                return isEditing ? ticked : startRest(ticked, Date.now());
              });
            }}
            onRemove={() => {
              onChange((draft) => removeSet(draft, id, set.key));
            }}
          />
        ))}
      </ul>
      <button
        type="button"
        className={`${TEXT_BUTTON_CLASSES} self-start`}
        aria-label={`Add set of ${name}`}
        onClick={() => {
          onChange((draft) => addSet(draft, id));
        }}
      >
        <span aria-hidden="true" className="mr-1">
          +
        </span>
        Add set
      </button>
    </article>
  );
}
