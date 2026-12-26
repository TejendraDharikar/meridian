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
              <Text style={{ color: colors.inkMuted }}>
                {MUSCLE_GROUP_LABELS[exercise.muscleGroup]} · {EXERCISE_KIND_LABELS[exercise.kind]}
              </Text>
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
  name: { fontSize: 16, fontWeight: "600" },
});
