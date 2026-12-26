"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { TextField } from "@/components/ui/text-field";
import { getProblemMessage } from "@/lib/problem";
import { useCreateTemplate, useReplaceTemplate } from "../api/use-gym";
import { usualPlan } from "../exercise-plan";
import type { Exercise, TemplateExercise, WorkoutTemplate } from "../types";
import { formatClock, MAX_SETS_PER_EXERCISE, parseClock, parseReps } from "../units";
import { MAX_EXERCISES, MAX_WORKOUT_NAME_LENGTH } from "../workout-draft";
import { ExercisePicker } from "./exercise-picker";

interface TemplateFormProps {
  exercises: readonly Exercise[];
  /** When given, the form edits this template instead of adding one. */
  template?: WorkoutTemplate;
  onClose: () => void;
}

/** One exercise being planned. The numbers stay text while they are typed. */
interface PlannedRow {
  exerciseId: string;
  setCount: number;
  reps: string;
  time: string;
}

function toRow({ exerciseId, setCount, targetReps, targetSeconds }: TemplateExercise): PlannedRow {
  return {
    exerciseId,
    setCount,
    reps: targetReps ? String(targetReps) : "",
    time: targetSeconds ? formatClock(targetSeconds) : "",
  };
}

function isWrong(text: string, parse: (text: string) => number | null): boolean {
  return text.trim() !== "" && parse(text) === null;
}

function toPlanned({ exerciseId, setCount, reps, time }: PlannedRow): TemplateExercise {
  return { exerciseId, setCount, targetReps: parseReps(reps), targetSeconds: parseClock(time) };
}

const TARGET_CLASSES =
  "min-h-11 w-20 rounded-xl bg-surface px-2 text-center font-semibold tabular-nums ring-1 ring-ink/20 placeholder:font-normal placeholder:text-ink/60 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent aria-invalid:ring-2 aria-invalid:ring-danger";

interface TargetFieldProps {
  label: string;
  /** What the field is for, with the exercise's name. */
  name: string;
  placeholder: string;
  value: string;
  isInvalid: boolean;
  onChange: (value: string) => void;
}

function TargetField({ label, name, placeholder, value, isInvalid, onChange }: TargetFieldProps) {
  return (
    <label className="flex items-center gap-2 text-sm">
      {label}
      <input
        type="text"
        autoComplete="off"
        aria-label={name}
        aria-invalid={isInvalid || undefined}
        placeholder={placeholder}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
        className={TARGET_CLASSES}
      />
    </label>
  );
}

interface SetCountProps {
  name: string;
  count: number;
  onChange: (count: number) => void;
}

function SetCountStepper({ name, count, onChange }: SetCountProps) {
  return (
    <div role="group" aria-label={`Sets of ${name}`} className="flex items-center">
      <button
        type="button"
        aria-label={`Fewer sets of ${name}`}
        className={TEXT_BUTTON_CLASSES}
        disabled={count <= 1}
        onClick={() => {
          onChange(count - 1);
        }}
      >
        −
      </button>
      <span className="min-w-14 text-center text-sm tabular-nums" aria-live="polite">
        {count} {count === 1 ? "set" : "sets"}
      </span>
      <button
        type="button"
        aria-label={`More sets of ${name}`}
        className={TEXT_BUTTON_CLASSES}
        disabled={count >= MAX_SETS_PER_EXERCISE}
        onClick={() => {
          onChange(count + 1);
        }}
      >
        +
      </button>
    </div>
  );
}

/** A name and a list of exercises, each with its planned sets, and reps and time if wanted. */
export function TemplateForm({ exercises, template, onClose }: TemplateFormProps) {
  const createTemplate = useCreateTemplate();
  const replaceTemplate = useReplaceTemplate();
  const save = template ? replaceTemplate : createTemplate;
  const [name, setName] = useState(template?.name ?? "");
  const [chosen, setChosen] = useState<readonly PlannedRow[]>(template?.exercises.map(toRow) ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const changeRow = (exerciseId: string, changes: Partial<PlannedRow>) => {
    setChosen(chosen.map((row) => (row.exerciseId === exerciseId ? { ...row, ...changes } : row)));
  };

  const submit = () => {
    const found =
      name.trim() === ""
        ? "Enter a name."
        : chosen.length === 0
          ? "Add at least one exercise."
          : chosen.some(({ reps, time }) => isWrong(reps, parseReps) || isWrong(time, parseClock))
            ? "Enter reps as a whole number, and time like 45 or 1:30."
            : null;
    setProblem(found);
    if (found) return;
    const body = { name: name.trim(), exercises: chosen.map(toPlanned) };
    if (template) {
      replaceTemplate.mutate(
        { params: { path: { workoutTemplateId: template.id } }, body },
        { onSuccess: onClose },
      );
    } else {
      createTemplate.mutate({ body }, { onSuccess: onClose });
    }
  };

  return (
    <form
      aria-label={template ? `Edit ${template.name}` : "New template"}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4 rounded-3xl bg-background p-4 motion-safe:animate-rise-in"
    >
      <TextField
        label="Template name"
        placeholder="Push day"
        maxLength={MAX_WORKOUT_NAME_LENGTH}
        value={name}
        onChange={(event) => {
          setName(event.target.value);
        }}
      />
      {chosen.length > 0 ? (
        <ul aria-label="Template exercises" className="flex flex-col gap-1">
          {chosen.map(({ exerciseId, setCount, reps, time }) => {
            const exercise = exerciseById.get(exerciseId);
            const exerciseName = exercise?.name ?? "Exercise";
            return (
              <li
                key={exerciseId}
                className="flex flex-wrap items-center justify-between gap-x-2 rounded-2xl bg-surface px-3 py-2"
              >
                <span className="font-semibold">{exerciseName}</span>
                <div className="flex items-center">
                  <SetCountStepper
                    name={exerciseName}
                    count={setCount}
                    onChange={(count) => {
                      changeRow(exerciseId, { setCount: count });
                    }}
                  />
                  <button
                    type="button"
                    className={TEXT_BUTTON_CLASSES}
                    aria-label={`Remove ${exerciseName}`}
                    onClick={() => {
                      setChosen(chosen.filter((item) => item.exerciseId !== exerciseId));
                    }}
                  >
                    Remove
                  </button>
                </div>
                <div className="flex w-full flex-wrap gap-x-4 gap-y-2 pb-1">
                  {exercise?.kind === "CARDIO" ? null : (
                    <TargetField
                      label="Reps"
                      name={`Reps per set of ${exerciseName}`}
                      placeholder="10"
                      value={reps}
                      isInvalid={isWrong(reps, parseReps)}
                      onChange={(value) => {
                        changeRow(exerciseId, { reps: value });
                      }}
                    />
                  )}
                  <TargetField
                    label="Time"
                    name={`Time per set of ${exerciseName}`}
                    placeholder="0:45"
                    value={time}
                    isInvalid={isWrong(time, parseClock)}
                    onChange={(value) => {
                      changeRow(exerciseId, { time: value });
                    }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      ) : null}
      {chosen.length < MAX_EXERCISES ? (
        <ExercisePicker
          exercises={exercises}
          chosenIds={new Set(chosen.map((item) => item.exerciseId))}
          onPick={(exerciseId) => {
            const added = exerciseById.get(exerciseId);
            if (added) setChosen([...chosen, toRow(usualPlan(added))]);
          }}
        />
      ) : null}
      {problem ? <FormAlert>{problem}</FormAlert> : null}
      {save.isError && !problem ? (
        <FormAlert>{getProblemMessage(save.error, "Could not save. Please try again.")}</FormAlert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          Save template
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
