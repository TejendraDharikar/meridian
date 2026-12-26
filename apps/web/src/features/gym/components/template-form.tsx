"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/form-alert";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { TextField } from "@/components/ui/text-field";
import { getProblemMessage } from "@/lib/problem";
import { useCreateTemplate, useReplaceTemplate } from "../api/use-gym";
import type { Exercise, WorkoutTemplate } from "../types";
import { MAX_EXERCISES, MAX_SETS_PER_EXERCISE, MAX_WORKOUT_NAME_LENGTH } from "../workout-draft";
import { ExercisePicker } from "./exercise-picker";

const DEFAULT_SET_COUNT = 3;

interface TemplateFormProps {
  exercises: readonly Exercise[];
  /** When given, the form edits this template instead of adding one. */
  template?: WorkoutTemplate;
  onClose: () => void;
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

/** A name and a list of exercises with how many sets of each. */
export function TemplateForm({ exercises, template, onClose }: TemplateFormProps) {
  const createTemplate = useCreateTemplate();
  const replaceTemplate = useReplaceTemplate();
  const save = template ? replaceTemplate : createTemplate;
  const [name, setName] = useState(template?.name ?? "");
  const [chosen, setChosen] = useState(template?.exercises ?? []);
  const [problem, setProblem] = useState<string | null>(null);
  const nameById = new Map(exercises.map((exercise) => [exercise.id, exercise.name]));

  const submit = () => {
    const found =
      name.trim() === ""
        ? "Enter a name."
        : chosen.length === 0
          ? "Add at least one exercise."
          : null;
    setProblem(found);
    if (found) return;
    const body = { name: name.trim(), exercises: chosen };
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
          {chosen.map(({ exerciseId, setCount }) => {
            const exerciseName = nameById.get(exerciseId) ?? "Exercise";
            return (
              <li
                key={exerciseId}
                className="flex flex-wrap items-center justify-between gap-x-2 rounded-2xl bg-surface px-3 py-1"
              >
                <span className="font-semibold">{exerciseName}</span>
                <div className="flex items-center">
                  <SetCountStepper
                    name={exerciseName}
                    count={setCount}
                    onChange={(count) => {
                      setChosen(
                        chosen.map((item) =>
                          item.exerciseId === exerciseId ? { ...item, setCount: count } : item,
                        ),
                      );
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
            setChosen([...chosen, { exerciseId, setCount: DEFAULT_SET_COUNT }]);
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
