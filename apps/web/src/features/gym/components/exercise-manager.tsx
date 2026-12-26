"use client";

import { type ReactNode, useState } from "react";
import { Button } from "@/components/ui/button";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { FormAlert } from "@/components/ui/form-alert";
import { RowActions } from "@/components/ui/row-actions";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { getProblemMessage } from "@/lib/problem";
import { useCreateExercise, useDeleteExercise, useUpdateExercise } from "../api/use-gym";
import type { Exercise, ExerciseKind, MuscleGroup } from "../types";
import { EXERCISE_KIND_LABELS, MUSCLE_GROUP_LABELS } from "../units";

const MAX_NAME_LENGTH = 60;
const KINDS = Object.keys(EXERCISE_KIND_LABELS) as ExerciseKind[];
const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];

interface ChoiceFieldProps<Value extends string> {
  label: string;
  options: readonly Value[];
  labels: Record<Value, string>;
  value: Value;
  onChange: (value: Value) => void;
}

function ChoiceField<Value extends string>(props: ChoiceFieldProps<Value>) {
  const { label, options, labels, value, onChange } = props;
  return (
    <SelectField
      label={label}
      value={value}
      onChange={(event) => {
        const chosen = options.find((option) => option === event.target.value);
        if (chosen) onChange(chosen);
      }}
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {labels[option]}
        </option>
      ))}
    </SelectField>
  );
}

/** Adds an exercise, or edits one. The kind is fixed once saved (ADR 0030). */
function ExerciseForm({
  exercise,
  onClose,
}: Readonly<{ exercise?: Exercise; onClose: () => void }>) {
  const createExercise = useCreateExercise();
  const updateExercise = useUpdateExercise();
  const save = exercise ? updateExercise : createExercise;
  const [name, setName] = useState(exercise?.name ?? "");
  const [kind, setKind] = useState<ExerciseKind>("STRENGTH");
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(exercise?.muscleGroup ?? "CHEST");
  const [isNameMissing, setIsNameMissing] = useState(false);

  const submit = () => {
    const trimmed = name.trim();
    setIsNameMissing(trimmed === "");
    if (trimmed === "") return;
    const body = { name: trimmed, muscleGroup };
    if (exercise) {
      updateExercise.mutate(
        { params: { path: { exerciseId: exercise.id } }, body },
        { onSuccess: onClose },
      );
    } else {
      createExercise.mutate({ body: { ...body, kind } }, { onSuccess: onClose });
    }
  };

  return (
    <form
      aria-label={exercise ? `Edit ${exercise.name}` : "New exercise"}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="flex flex-col gap-4 rounded-2xl bg-background p-4 motion-safe:animate-row-in"
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          label="Name"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          error={isNameMissing ? "Enter a name" : undefined}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        {exercise ? null : (
          <ChoiceField
            label="Kind"
            options={KINDS}
            labels={EXERCISE_KIND_LABELS}
            value={kind}
            onChange={setKind}
          />
        )}
        <ChoiceField
          label="Muscle group"
          options={MUSCLE_GROUPS}
          labels={MUSCLE_GROUP_LABELS}
          value={muscleGroup}
          onChange={setMuscleGroup}
        />
      </div>
      {save.isError ? (
        <FormAlert>{getProblemMessage(save.error, "Could not save. Please try again.")}</FormAlert>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isPending={save.isPending} pendingLabel="Saving…">
          Save exercise
        </Button>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

type RowMode = "view" | "edit" | "delete";

function ExerciseRow({ exercise }: Readonly<{ exercise: Exercise }>): ReactNode {
  const deleteExercise = useDeleteExercise();
  const [mode, setMode] = useState<RowMode>("view");
  const showRow = () => {
    deleteExercise.reset();
    setMode("view");
  };
  if (mode === "edit") return <ExerciseForm exercise={exercise} onClose={showRow} />;
  if (mode === "delete") {
    return (
      <DeleteConfirmation
        label={`Delete ${exercise.name}?`}
        isPending={deleteExercise.isPending}
        errorMessage={
          deleteExercise.isError
            ? getProblemMessage(deleteExercise.error, "Could not delete it. Please try again.")
            : undefined
        }
        onConfirm={() => {
          deleteExercise.mutate({ params: { path: { exerciseId: exercise.id } } });
        }}
        onCancel={showRow}
      >
        Delete {exercise.name}?
      </DeleteConfirmation>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <div>
        <p className="font-semibold break-words">{exercise.name}</p>
        <p className="text-sm text-ink/75">
          {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · {EXERCISE_KIND_LABELS[exercise.kind]}
        </p>
      </div>
      <RowActions
        editLabel={`Edit ${exercise.name}`}
        deleteLabel={`Delete ${exercise.name}`}
        onEdit={() => {
          setMode("edit");
        }}
        onDelete={() => {
          setMode("delete");
        }}
      />
    </div>
  );
}

/** The user's exercises: add, rename, regroup and delete. */
export function ExerciseManager({ exercises }: Readonly<{ exercises: readonly Exercise[] }>) {
  const [isAdding, setIsAdding] = useState(false);
  return (
    <section
      aria-labelledby="exercises-heading"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="exercises-heading" className="font-display text-xl font-bold">
          Exercises
        </h2>
        {isAdding ? null : (
          <Button
            onClick={() => {
              setIsAdding(true);
            }}
          >
            New exercise
          </Button>
        )}
      </div>
      {isAdding ? (
        <ExerciseForm
          onClose={() => {
            setIsAdding(false);
          }}
        />
      ) : null}
      <ul aria-label="Exercises" className="flex flex-col divide-y divide-ink/10">
        {exercises.map((exercise) => (
          <li key={exercise.id} className="py-3">
            <ExerciseRow exercise={exercise} />
          </li>
        ))}
      </ul>
    </section>
  );
}
