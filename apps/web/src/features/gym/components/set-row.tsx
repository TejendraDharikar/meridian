"use client";

import { useState } from "react";
import type { ExerciseKind } from "../types";
import { StopIcon, StopwatchIcon } from "@/components/icons";
import { useNow } from "@/lib/use-now";
import { formatClock, parseClock, parseSetFields, type SetFields, setFieldLabels } from "../units";
import { type DraftSet, filledFields, timedSeconds } from "../workout-draft";

/** What to fix in a set that cannot be saved. */
function invalidText({ time }: DraftSet, kind: ExerciseKind): string {
  if (time.trim() !== "" && parseClock(time) === null) return "Enter the time like 45 or 1:30";
  return kind === "STRENGTH"
    ? "Enter reps and weight"
    : `Enter ${setFieldLabels(kind).amount.toLowerCase()}`;
}

interface SetTiming {
  /** When this set's stopwatch was started, or null while it is not running. */
  startedAt: number | null;
  onStart: () => void;
  onStop: () => void;
}

interface SetRowProps {
  exerciseName: string;
  kind: ExerciseKind;
  /** 1 for the first set. */
  number: number;
  set: DraftSet;
  /** Shown greyed out in blank fields, and used when a blank set is ticked. */
  suggestion: SetFields | undefined;
  /** The record this set beats, in words. */
  record: string | null;
  /** Null for cardio, whose first field is its time, and for a saved workout being edited. */
  stopwatch: SetTiming | null;
  onChange: (changes: Partial<Pick<DraftSet, "amount" | "load" | "time">>) => void;
  /** Ticks with the final values of both fields, or unticks with null. */
  onTick: (fields: SetFields | null) => void;
  onRemove: () => void;
}

const FIELD_CLASSES =
  "min-h-11 w-full min-w-0 rounded-xl bg-surface px-2 text-center font-semibold tabular-nums ring-1 ring-ink/20 placeholder:font-normal placeholder:text-ink/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-invalid:ring-2 aria-invalid:ring-danger";

/** The columns, shared with the header above the rows. The time moves below on phones. */
export const SET_COLUMNS_CLASSES: Record<"timed" | "untimed", string> = {
  timed:
    "grid-cols-[1.5rem_1fr_1fr_2.75rem_2.75rem] sm:grid-cols-[1.5rem_1fr_1fr_1fr_2.75rem_2.75rem_2.75rem]",
  untimed: "grid-cols-[1.5rem_1fr_1fr_2.75rem_2.75rem]",
};

/** The seconds going by, so only this renders every second. */
function RunningTime({ startedAt, label }: Readonly<{ startedAt: number; label: string }>) {
  return (
    <span
      role="timer"
      aria-label={label}
      className="grid min-h-11 place-items-center rounded-xl bg-accent font-display font-bold tabular-nums text-on-accent"
    >
      {formatClock(timedSeconds(startedAt, useNow()))}
    </span>
  );
}

function StopwatchButton({ name, stopwatch }: Readonly<{ name: string; stopwatch: SetTiming }>) {
  const isRunning = stopwatch.startedAt !== null;
  return (
    <button
      type="button"
      aria-label={isRunning ? `Stop timing ${name}` : `Time ${name}`}
      onClick={isRunning ? stopwatch.onStop : stopwatch.onStart}
      className="grid size-11 place-items-center rounded-xl text-accent-strong ring-1 ring-ink/20 transition-transform active:scale-90 hover:bg-accent/12 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent max-sm:col-start-4 max-sm:row-start-2"
    >
      {isRunning ? <StopIcon className="size-5" /> : <StopwatchIcon className="size-5" />}
    </button>
  );
}

/**
 * One set: two number fields, how long it took, and a tick. A blank set can be ticked to repeat the
 * suggestion. The time is never suggested, because it is measured.
 */
export function SetRow(props: SetRowProps) {
  const {
    exerciseName,
    kind,
    number,
    set,
    suggestion,
    record,
    stopwatch,
    onChange,
    onTick,
    onRemove,
  } = props;
  const [hasFailedTick, setHasFailedTick] = useState(false);
  const labels = setFieldLabels(kind);
  const name = `${exerciseName} set ${String(number)}`;
  const isTimed = kind !== "CARDIO";
  // A ticked set is saved as typed; only an unticked one can still take the suggestion.
  const isInvalid = set.isDone
    ? !parseSetFields(set, kind)
    : hasFailedTick && !parseSetFields({ ...filledFields(set, suggestion), time: set.time }, kind);

  const toggle = () => {
    if (set.isDone) {
      onTick(null);
      return;
    }
    const fields = filledFields(set, suggestion);
    const isValid = parseSetFields({ ...fields, time: set.time }, kind) !== null;
    setHasFailedTick(!isValid);
    if (isValid) onTick(fields);
  };

  const field = (key: keyof SetFields) => (
    <input
      type="text"
      inputMode={key === "amount" && kind !== "CARDIO" ? "numeric" : "decimal"}
      autoComplete="off"
      aria-label={`${name} ${labels[key]}`}
      aria-invalid={isInvalid || undefined}
      className={FIELD_CLASSES}
      placeholder={suggestion?.[key] ?? ""}
      value={set[key]}
      onChange={(event) => {
        onChange({ [key]: event.target.value });
      }}
    />
  );

  return (
    <li className="motion-safe:animate-row-in">
      <div
        className={`grid ${SET_COLUMNS_CLASSES[isTimed ? "timed" : "untimed"]} items-center gap-2 rounded-2xl p-1 transition-colors duration-300 ${set.isDone ? "bg-accent/12" : ""}`}
      >
        <span aria-hidden="true" className="text-center text-sm font-semibold text-ink/75">
          {number}
        </span>
        {field("amount")}
        {field("load")}
        {isTimed ? (
          <div className="max-sm:col-span-2 max-sm:col-start-2 max-sm:row-start-2">
            {stopwatch?.startedAt == null ? (
              <input
                type="text"
                // Letters too, because "1:30" needs a colon that number pads leave out.
                autoComplete="off"
                aria-label={`${name} time`}
                aria-invalid={isInvalid || undefined}
                className={FIELD_CLASSES}
                placeholder="Time"
                value={set.time}
                onChange={(event) => {
                  onChange({ time: event.target.value });
                }}
              />
            ) : (
              <RunningTime startedAt={stopwatch.startedAt} label={`${name} time`} />
            )}
          </div>
        ) : null}
        {isTimed && stopwatch ? <StopwatchButton name={name} stopwatch={stopwatch} /> : null}
        <button
          type="button"
          role="checkbox"
          aria-checked={set.isDone}
          aria-label={`${name} done`}
          onClick={toggle}
          className={`col-start-4 row-start-1 grid size-11 place-items-center rounded-xl ring-1 transition-[background-color,transform] ${isTimed ? "sm:col-start-6" : ""} duration-200 active:scale-90 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${
            set.isDone
              ? "bg-accent text-on-accent ring-accent motion-safe:animate-pop-in"
              : "bg-surface text-ink/40 ring-ink/20 hover:bg-ink/5"
          }`}
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={3}
            strokeLinecap="round"
            strokeLinejoin="round"
            className="size-5"
          >
            <path d="m5 12 5 5 9-10" />
          </svg>
        </button>
        <button
          type="button"
          aria-label={`Remove ${name}`}
          onClick={onRemove}
          className={`col-start-5 row-start-1 grid size-11 place-items-center rounded-xl text-xl ${isTimed ? "sm:col-start-7" : ""} text-ink/75 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent`}
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {isInvalid ? (
        <p role="alert" className="px-8 text-sm font-medium text-danger">
          {invalidText(set, kind)}
        </p>
      ) : null}
      {set.isDone && record ? (
        <p
          role="status"
          className="mx-8 mb-1 w-fit rounded-full bg-highlight px-3 py-0.5 text-sm font-bold text-hero motion-safe:animate-pop-in"
        >
          New record: {record}
        </p>
      ) : null}
    </li>
  );
}
