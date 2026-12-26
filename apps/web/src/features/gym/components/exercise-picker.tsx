"use client";

import { SelectField } from "@/components/ui/select-field";
import type { Exercise, MuscleGroup } from "../types";
import { MUSCLE_GROUP_LABELS } from "../units";

interface ExercisePickerProps {
  exercises: readonly Exercise[];
  /** Left out of the list, because they are already chosen. */
  chosenIds: ReadonlySet<string>;
  onPick: (exerciseId: string) => void;
}

const MUSCLE_GROUPS = Object.keys(MUSCLE_GROUP_LABELS) as MuscleGroup[];

/** Adds an exercise as soon as one is chosen, then goes back to its prompt. */
export function ExercisePicker({ exercises, chosenIds, onPick }: ExercisePickerProps) {
  const available = exercises.filter((exercise) => !chosenIds.has(exercise.id));
  return (
    <SelectField
      label="Add an exercise"
      value=""
      onChange={(event) => {
        if (event.target.value) onPick(event.target.value);
      }}
    >
      <option value="">Choose…</option>
      {MUSCLE_GROUPS.map((group) => {
        const inGroup = available.filter((exercise) => exercise.muscleGroup === group);
        if (inGroup.length === 0) return null;
        return (
          <optgroup key={group} label={MUSCLE_GROUP_LABELS[group]}>
            {inGroup.map((exercise) => (
              <option key={exercise.id} value={exercise.id}>
                {exercise.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </SelectField>
  );
}
