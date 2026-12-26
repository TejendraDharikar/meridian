"use client";

import { formatShortDate } from "@/lib/calendar-date";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { useExerciseProgress } from "../api/use-gym";
import { recordBeatenBy } from "../records";
import type { Exercise, ExerciseProgress } from "../types";
import type { ChangeDraft } from "../use-workout-draft";
import {
  formatClock,
  formatPlan,
  formatSet,
  hasPlan,
  parseClock,
  parseSetFields,
  setFieldLabels,
  toSetFields,
} from "../units";
import {
  addSet,
  changeSet,
  type DraftExercise,
  type DraftSet,
  removeExercise,
  removeSet,
  plannedAmountOf,
  startRest,
  startTiming,
  stopTiming,
  suggestSets,
  type WorkoutDraft,
} from "../workout-draft";
import { SET_COLUMNS_CLASSES, SetRow } from "./set-row";

interface DraftExerciseCardProps {
  exercise: Exercise;
  /** Its sets and the template's plan for them. */
  planned: DraftExercise;
  timing: WorkoutDraft["timing"];
  /** A saved workout being edited: no rest timer, and its own sets are already in the records. */
  isEditing: boolean;
  onChange: ChangeDraft;
}

/** The times on ticked sets, added up. */
function sumTimes(sets: readonly DraftSet[]): number {
  return sets.reduce((sum, set) => sum + (set.isDone ? (parseClock(set.time) ?? 0) : 0), 0);
}

function lastTimeText({ lastWorkout }: ExerciseProgress, kind: Exercise["kind"]): string {
  if (!lastWorkout) return "First time. Have a good one!";
  const sets = lastWorkout.sets.map((set) => formatSet(set, kind)).join(", ");
  return `Last time (${formatShortDate(lastWorkout.date)}): ${sets}`;
}

/** One exercise in the workout in progress, with last time's sets as suggestions. */
export function DraftExerciseCard({
  exercise,
  planned,
  timing,
  isEditing,
  onChange,
}: DraftExerciseCardProps) {
  const { id, name, kind } = exercise;
  const { sets } = planned;
  const planText = formatPlan({ ...planned, setCount: sets.length }, kind);
  const totalSeconds = kind === "CARDIO" ? 0 : sumTimes(sets);
  const progress = useExerciseProgress(id);
  const lastSets = isEditing ? [] : (progress.data?.lastWorkout?.sets ?? []);
  const suggestions = suggestSets(
    sets,
    lastSets.map((set) => toSetFields(set, kind)),
    plannedAmountOf(planned, kind),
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
          <p className="flex flex-wrap gap-2 text-sm font-semibold empty:hidden">
            {hasPlan(planned) ? (
              <span className="mt-1 rounded-full bg-accent/12 px-3 py-0.5 text-accent-strong">
                Plan: {planText}
              </span>
            ) : null}
            {totalSeconds > 0 ? (
              <span className="mt-1 rounded-full bg-ink/8 px-3 py-0.5">
                Time: {formatClock(totalSeconds)}
              </span>
            ) : null}
          </p>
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
        className={`grid ${SET_COLUMNS_CLASSES[kind === "CARDIO" ? "untimed" : "timed"]} gap-2 px-1 text-center text-xs font-semibold text-ink/75`}
      >
        <span>Set</span>
        <span>{labels.amount}</span>
        <span>{labels.load}</span>
        {kind === "CARDIO" ? null : <span className="max-sm:hidden">Time</span>}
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
            stopwatch={
              isEditing
                ? null
                : {
                    startedAt: timing?.setKey === set.key ? timing.startedAt : null,
                    onStart: () => {
                      onChange((draft) => startTiming(draft, set.key, Date.now()));
                    },
                    onStop: () => {
                      onChange((draft) => stopTiming(draft, Date.now()));
                    },
                  }
            }
            onChange={(changes) => {
              onChange((draft) => changeSet(draft, id, set.key, changes));
            }}
            onTick={(fields) => {
              onChange((draft) => {
                if (!fields) return changeSet(draft, id, set.key, { isDone: false });
                const now = Date.now();
                // Ticking the set being timed also stops its stopwatch.
                const timed = draft.timing?.setKey === set.key ? stopTiming(draft, now) : draft;
                const ticked = changeSet(timed, id, set.key, { ...fields, isDone: true });
                return isEditing ? ticked : startRest(ticked, now);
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
