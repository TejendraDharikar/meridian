import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { TextField } from "@/components/text-field";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { ExerciseChooser } from "./exercise-chooser";
import { usualPlan } from "./exercise-plan";
import type { Exercise, TemplateExercise, WorkoutTemplate } from "./types";
import { formatPlan, MAX_SETS_PER_EXERCISE } from "./units";
import { useSaveTemplate } from "./use-gym";
import { MAX_EXERCISES, MAX_WORKOUT_NAME_LENGTH } from "./workout-draft";

const SAVE_FAILED = "Could not save the template. Please try again.";

interface TemplateExerciseRowProps {
  /** Missing only when it was deleted on another device meanwhile. */
  exercise: Exercise | undefined;
  planned: TemplateExercise;
  onChange: (setCount: number) => void;
  onRemove: () => void;
}

function TemplateExerciseRow(props: Readonly<TemplateExerciseRowProps>) {
  const { exercise, planned, onChange, onRemove } = props;
  const { setCount } = planned;
  const name = exercise?.name ?? "Exercise";
  const colors = useColors();
  return (
    <View>
      <Text style={[styles.name, { color: colors.ink }]}>{name}</Text>
      <View style={styles.row}>
        <TextButton
          label="−"
          accessibilityLabel={`Fewer sets of ${name}`}
          isDisabled={setCount <= 1}
          onPress={() => {
            onChange(setCount - 1);
          }}
        />
        <Text accessibilityLiveRegion="polite" style={{ color: colors.ink }}>
          {formatPlan(planned, exercise?.kind ?? "STRENGTH")}
        </Text>
        <TextButton
          label="+"
          accessibilityLabel={`More sets of ${name}`}
          isDisabled={setCount >= MAX_SETS_PER_EXERCISE}
          onPress={() => {
            onChange(setCount + 1);
          }}
        />
        <TextButton label="Remove" accessibilityLabel={`Remove ${name}`} onPress={onRemove} />
      </View>
    </View>
  );
}

interface TemplateFormProps {
  exercises: readonly Exercise[];
  /** The template to edit; left out, the form adds a new one. */
  template?: WorkoutTemplate;
  onClose: () => void;
}

/** A name and a list of exercises with how many sets of each, starting from their usual plan. */
export function TemplateForm({ exercises, template, onClose }: Readonly<TemplateFormProps>) {
  const saveTemplate = useSaveTemplate();
  const [name, setName] = useState(template?.name ?? "");
  const [chosen, setChosen] = useState<readonly TemplateExercise[]>(template?.exercises ?? []);
  const [hasTried, setHasTried] = useState(false);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const isNameMissing = name.trim() === "";

  const submit = () => {
    setHasTried(true);
    if (isNameMissing || chosen.length === 0) return;
    saveTemplate.mutate(
      { id: template?.id, body: { name: name.trim(), exercises: [...chosen] } },
      { onSuccess: onClose },
    );
  };

  return (
    <Card>
      <Heading size="card">{template ? `Edit ${template.name}` : "New template"}</Heading>
      <TextField
        label="Template name"
        placeholder="Push day"
        value={name}
        maxLength={MAX_WORKOUT_NAME_LENGTH}
        onChangeText={setName}
        error={hasTried && isNameMissing ? "Enter a name" : undefined}
      />
      {chosen.map((planned) => (
        <TemplateExerciseRow
          key={planned.exerciseId}
          exercise={exerciseById.get(planned.exerciseId)}
          planned={planned}
          onChange={(setCount) => {
            setChosen(chosen.map((item) => (item === planned ? { ...item, setCount } : item)));
          }}
          onRemove={() => {
            setChosen(chosen.filter((item) => item !== planned));
          }}
        />
      ))}
      {chosen.length < MAX_EXERCISES ? (
        <ExerciseChooser
          verb="Add"
          exercises={exercises}
          hiddenIds={new Set(chosen.map((item) => item.exerciseId))}
          onChoose={(exercise) => {
            setChosen([...chosen, usualPlan(exercise)]);
          }}
        />
      ) : null}
      {hasTried && chosen.length === 0 ? <Notice message="Add at least one exercise." /> : null}
      {saveTemplate.isError ? (
        <Notice message={requestErrorMessage(saveTemplate.error, SAVE_FAILED)} />
      ) : null}
      <Button
        label="Save template"
        pendingLabel="Saving…"
        isPending={saveTemplate.isPending}
        onPress={submit}
      />
      <Button label="Cancel" variant="secondary" onPress={onClose} />
    </Card>
  );
}

const styles = StyleSheet.create({
  name: { fontSize: 16, fontWeight: "600" },
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
});
