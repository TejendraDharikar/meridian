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
import {
  DEFAULT_SET_COUNT,
  describeUsualPlan,
  parsePlanFields,
  type PlanFields,
  toPlanFields,
} from "../exercise-plan";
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

interface PlanFieldsProps {
  kind: ExerciseKind;
  fields: PlanFields;
  errors: Partial<Record<keyof PlanFields, string>>;
  onChange: (changes: Partial<PlanFields>) => void;
}

/** What is usually done, which workouts and templates then start with. */
function UsualSets({ kind, fields, errors, onChange }: PlanFieldsProps) {
  const isCardio = kind === "CARDIO";
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="font-semibold">Usual sets (optional)</legend>
      <p className="text-sm text-ink/75">
        Workouts and templates start with these, so you do not type them again.
      </p>
      <div className={`grid gap-3 ${isCardio ? "grid-cols-2" : "grid-cols-3"}`}>
        <TextField
          label="Sets"
          inputMode="numeric"
          autoComplete="off"
          placeholder={String(DEFAULT_SET_COUNT)}
          value={fields.sets}
          error={errors.sets}
          onChange={(event) => {
            onChange({ sets: event.target.value });
          }}
        />
        {isCardio ? null : (
          <TextField
            label="Reps"
            inputMode="numeric"
            autoComplete="off"
            placeholder="10"
            value={fields.reps}
            error={errors.reps}
            onChange={(event) => {
              onChange({ reps: event.target.value });
            }}
          />
        )}
        <TextField
          label="Time"
          autoComplete="off"
          placeholder={isCardio ? "20:00" : "0:45"}
          value={fields.time}
          error={errors.time}
          onChange={(event) => {
            onChange({ time: event.target.value });
          }}
        />
      </div>
    </fieldset>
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
  const [kind, setKind] = useState<ExerciseKind>(exercise?.kind ?? "STRENGTH");
  const [muscleGroup, setMuscleGroup] = useState<MuscleGroup>(exercise?.muscleGroup ?? "CHEST");
  const [isNameMissing, setIsNameMissing] = useState(false);
  const [plan, setPlan] = useState(() => toPlanFields(exercise));
  const [planErrors, setPlanErrors] = useState<PlanFieldsProps["errors"]>({});

  const submit = () => {
    const trimmed = name.trim();
    setIsNameMissing(trimmed === "");
    const parsed = parsePlanFields(plan, kind);
    setPlanErrors(parsed.ok ? {} : parsed.wrong);
    if (trimmed === "" || !parsed.ok) return;
    const body = { name: trimmed, muscleGroup, ...parsed.targets };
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
      <UsualSets
        kind={kind}
        fields={plan}
        errors={planErrors}
        onChange={(changes) => {
          setPlan((current) => ({ ...current, ...changes }));
        }}
      />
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
  const usual = describeUsualPlan(exercise);
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <div>
        <p className="font-semibold break-words">{exercise.name}</p>
        <p className="text-sm text-ink/75">
          {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · {EXERCISE_KIND_LABELS[exercise.kind]}
          {usual ? <span className="font-semibold text-accent-strong"> · {usual}</span> : null}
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

/** The user's exercises: add, change, plan and delete. */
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
