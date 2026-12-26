import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { confirmDelete } from "@/components/entry-actions";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { TextField } from "@/components/text-field";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import {
  DEFAULT_SET_COUNT,
  describeUsualPlan,
  parsePlanFields,
  type PlanFields,
  toPlanFields,
} from "./exercise-plan";
import {
  EXERCISE_KIND_CHOICES,
  EXERCISE_KIND_LABELS,
  MUSCLE_GROUP_CHOICES,
  MUSCLE_GROUP_LABELS,
} from "./labels";
import type { Exercise, ExerciseKind, MuscleGroup } from "./types";
import { useCreateExercise, useDeleteExercise, useUpdateExercise } from "./use-gym";

const MAX_NAME_LENGTH = 60;
const SAVE_FAILED = "Could not save the exercise. Please try again.";
const DELETE_FAILED = "Could not delete the exercise. Please try again.";
const NEW_EXERCISE = "new";

interface UsualSetsProps {
  kind: ExerciseKind;
  fields: PlanFields;
  errors: Partial<Record<keyof PlanFields, string>>;
  onChange: (changes: Partial<PlanFields>) => void;
}

/** What is usually done, which workouts and templates then start with. */
function UsualSets({ kind, fields, errors, onChange }: Readonly<UsualSetsProps>) {
  const colors = useColors();
  const isCardio = kind === "CARDIO";
  return (
    <View style={styles.plan}>
      <Text style={[styles.name, { color: colors.ink }]}>Usual sets (optional)</Text>
      <Text style={{ color: colors.inkMuted }}>
        Workouts and templates start with these, so you do not type them again.
      </Text>
      <View style={styles.planFields}>
        <View style={styles.text}>
          <TextField
            label="Sets"
            keyboardType="number-pad"
            placeholder={String(DEFAULT_SET_COUNT)}
            value={fields.sets}
            error={errors.sets}
            onChangeText={(sets) => {
              onChange({ sets });
            }}
          />
        </View>
        {isCardio ? null : (
          <View style={styles.text}>
            <TextField
              label="Reps"
              keyboardType="number-pad"
              placeholder="10"
              value={fields.reps}
              error={errors.reps}
              onChangeText={(reps) => {
                onChange({ reps });
              }}
            />
          </View>
        )}
        <View style={styles.text}>
          <TextField
            label="Time"
            // The full keyboard: number pads have no colon, which "1:30" needs.
            placeholder={isCardio ? "20:00" : "0:45"}
            value={fields.time}
            error={errors.time}
            onChangeText={(time) => {
              onChange({ time });
            }}
          />
        </View>
      </View>
    </View>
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
  const [planErrors, setPlanErrors] = useState<UsualSetsProps["errors"]>({});

  const submit = () => {
    const trimmed = name.trim();
    setIsNameMissing(trimmed === "");
    const parsed = parsePlanFields(plan, kind);
    setPlanErrors(parsed.ok ? {} : parsed.wrong);
    if (trimmed === "" || !parsed.ok) return;
    const body = { name: trimmed, muscleGroup, ...parsed.targets };
    if (exercise) {
      updateExercise.mutate({ exerciseId: exercise.id, body }, { onSuccess: onClose });
    } else {
      createExercise.mutate({ ...body, kind }, { onSuccess: onClose });
    }
  };

  return (
    <Card>
      <Heading size="card">{exercise ? `Edit ${exercise.name}` : "New exercise"}</Heading>
      <TextField
        label="Name"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        onChangeText={setName}
        error={isNameMissing ? "Enter a name" : undefined}
      />
      {exercise ? null : (
        <ChoiceGroup label="Kind" choices={EXERCISE_KIND_CHOICES} value={kind} onChange={setKind} />
      )}
      <ChoiceGroup
        label="Muscle group"
        choices={MUSCLE_GROUP_CHOICES}
        value={muscleGroup}
        onChange={setMuscleGroup}
      />
      <UsualSets
        kind={kind}
        fields={plan}
        errors={planErrors}
        onChange={(changes) => {
          setPlan((current) => ({ ...current, ...changes }));
        }}
      />
      {save.isError ? <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} /> : null}
      <Button
        label="Save exercise"
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}

/** "Chest · Weights · 3 × 10" */
function describeExercise(exercise: Exercise): string {
  const { muscleGroup, kind } = exercise;
  const usual = describeUsualPlan(exercise);
  return [
    MUSCLE_GROUP_LABELS[muscleGroup],
    EXERCISE_KIND_LABELS[kind],
    ...(usual ? [usual] : []),
  ].join(" · ");
}

/** The user's exercises: add, rename, regroup and delete. */
export function ExercisesView({ exercises }: Readonly<{ exercises: readonly Exercise[] }>) {
  const colors = useColors();
  const deleteExercise = useDeleteExercise();
  /** The ID of the exercise being edited, or NEW_EXERCISE. */
  const [openForm, setOpenForm] = useState<string | null>(null);
  const closeForm = () => {
    setOpenForm(null);
  };

  return (
    <View style={styles.view}>
      {openForm === NEW_EXERCISE ? (
        <ExerciseForm onClose={closeForm} />
      ) : (
        <Button
          label="New exercise"
          onPress={() => {
            setOpenForm(NEW_EXERCISE);
          }}
        />
      )}
      {deleteExercise.isError ? (
        <Notice message={requestErrorMessage(deleteExercise.error, DELETE_FAILED)} />
      ) : null}
      {exercises.map((exercise) =>
        openForm === exercise.id ? (
          <ExerciseForm key={exercise.id} exercise={exercise} onClose={closeForm} />
        ) : (
          <View key={exercise.id} style={[styles.row, { borderColor: colors.border }]}>
            <View style={styles.text}>
              <Text style={[styles.name, { color: colors.ink }]}>{exercise.name}</Text>
              <Text style={{ color: colors.inkMuted }}>{describeExercise(exercise)}</Text>
            </View>
            <TextButton
              label="Edit"
              accessibilityLabel={`Edit ${exercise.name}`}
              onPress={() => {
                setOpenForm(exercise.id);
              }}
            />
            <TextButton
              label="Delete"
              accessibilityLabel={`Delete ${exercise.name}`}
              tone="danger"
              onPress={() => {
                confirmDelete(
                  `Delete ${exercise.name}?`,
                  "Exercises used in a workout are kept.",
                  () => {
                    deleteExercise.mutate(exercise.id);
                  },
                );
              }}
            />
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  view: { gap: SPACING.sm },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: SPACING.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  text: { flex: 1 },
  plan: { gap: SPACING.xs },
  planFields: { flexDirection: "row", gap: SPACING.sm },
  name: { fontSize: 16, fontWeight: "600" },
});
