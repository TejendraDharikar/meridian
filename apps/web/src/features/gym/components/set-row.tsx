"use client";

import { useState } from "react";
import type { ExerciseKind } from "../types";
import { parseSetFields, type SetFields, setFieldLabels } from "../units";
import { type DraftSet, filledFields } from "../workout-draft";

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
  onChange: (changes: Partial<SetFields>) => void;
  /** Ticks with the final values of both fields, or unticks with null. */
  onTick: (fields: SetFields | null) => void;
  onRemove: () => void;
}

const FIELD_CLASSES =
  "min-h-11 w-full min-w-0 rounded-xl bg-surface px-2 text-center font-semibold tabular-nums ring-1 ring-ink/20 placeholder:font-normal placeholder:text-ink/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-invalid:ring-2 aria-invalid:ring-danger";

/** One set: two number fields and a tick. A blank set can be ticked to repeat the suggestion. */
export function SetRow(props: SetRowProps) {
  const { exerciseName, kind, number, set, suggestion, record, onChange, onTick, onRemove } = props;
  const [hasFailedTick, setHasFailedTick] = useState(false);
  const labels = setFieldLabels(kind);
  const name = `${exerciseName} set ${String(number)}`;
  // A ticked set is saved as typed; only an unticked one can still take the suggestion.
  const isInvalid = set.isDone
    ? !parseSetFields(set, kind)
    : hasFailedTick && !parseSetFields(filledFields(set, suggestion), kind);

  const toggle = () => {
    if (set.isDone) {
      onTick(null);
      return;
    }
    const fields = filledFields(set, suggestion);
    const isValid = parseSetFields(fields, kind) !== null;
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
        className={`grid grid-cols-[1.5rem_1fr_1fr_2.75rem_2.75rem] items-center gap-2 rounded-2xl p-1 transition-colors duration-300 ${set.isDone ? "bg-accent/12" : ""}`}
      >
        <span aria-hidden="true" className="text-center text-sm font-semibold text-ink/75">
          {number}
        </span>
        {field("amount")}
        {field("load")}
        <button
          type="button"
          role="checkbox"
          aria-checked={set.isDone}
          aria-label={`${name} done`}
          onClick={toggle}
          className={`grid size-11 place-items-center rounded-xl ring-1 transition-[background-color,transform] duration-200 active:scale-90 motion-reduce:active:scale-100 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent ${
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
          className="grid size-11 place-items-center rounded-xl text-xl text-ink/75 hover:bg-ink/5 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {isInvalid ? (
        <p role="alert" className="px-8 text-sm font-medium text-danger">
          {kind === "STRENGTH" ? "Enter reps and weight" : `Enter ${labels.amount.toLowerCase()}`}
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
