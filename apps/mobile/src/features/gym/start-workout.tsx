import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { withUsualPlans } from "./exercise-plan";
import { TemplateForm } from "./template-form";
import type { Exercise, WorkoutTemplate } from "./types";
import { formatPlan } from "./units";
import { useDeleteTemplate, useWorkoutTemplates } from "./use-gym";

const LOAD_FAILED = "Could not load your templates. Pull down to try again.";
const DELETE_FAILED = "Could not delete the template. Please try again.";
const NEW_TEMPLATE = "new";

interface TemplateCardProps {
  template: WorkoutTemplate;
  exerciseById: ReadonlyMap<string, Exercise>;
  onStart: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function TemplateCard(props: Readonly<TemplateCardProps>) {
  const { template, exerciseById, onStart, onEdit, onDelete } = props;
  const colors = useColors();
  const summary = template.exercises.flatMap((planned) => {
    const exercise = exerciseById.get(planned.exerciseId);
    return exercise ? [`${exercise.name} ${formatPlan(planned, exercise.kind)}`] : [];
  });
  return (
    <Card>
      <Heading size="card">{template.name}</Heading>
      <Text style={{ color: colors.inkMuted }}>{summary.join(", ") || "No exercises left"}</Text>
      <View style={styles.actions}>
        <TextButton label="Start" accessibilityLabel={`Start ${template.name}`} onPress={onStart} />
        <TextButton label="Edit" accessibilityLabel={`Edit ${template.name}`} onPress={onEdit} />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${template.name}`}
          tone="danger"
          onPress={() => {
            confirmDelete(`Delete ${template.name}?`, "Workouts done with it stay.", onDelete);
          }}
        />
      </View>
    </Card>
  );
}

interface StartWorkoutProps {
  exercises: readonly Exercise[];
  /** Starts empty when no template is given. */
  onStart: (template?: WorkoutTemplate) => void;
}

/** Start from a template or with nothing, and manage the templates. */
export function StartWorkout({ exercises, onStart }: Readonly<StartWorkoutProps>) {
  const templates = useWorkoutTemplates();
  const deleteTemplate = useDeleteTemplate();
  /** The ID of the template being edited, or NEW_TEMPLATE. */
  const [openForm, setOpenForm] = useState<string | null>(null);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));
  const closeForm = () => {
    setOpenForm(null);
  };

  return (
    <View style={styles.section}>
      <Button
        label="Start empty workout"
        onPress={() => {
          onStart();
        }}
      />
      {templates.error ? (
        <Notice message={requestErrorMessage(templates.error, LOAD_FAILED)} />
      ) : null}
      {deleteTemplate.isError ? (
        <Notice message={requestErrorMessage(deleteTemplate.error, DELETE_FAILED)} />
      ) : null}
      {templates.data?.map((template) =>
        openForm === template.id ? (
          <TemplateForm
            key={template.id}
            exercises={exercises}
            template={template}
            onClose={closeForm}
          />
        ) : (
          <TemplateCard
            key={template.id}
            template={withUsualPlans(template, exerciseById)}
            exerciseById={exerciseById}
            onStart={() => {
              onStart(withUsualPlans(template, exerciseById));
            }}
            onEdit={() => {
              setOpenForm(template.id);
            }}
            onDelete={() => {
              deleteTemplate.mutate(template.id);
            }}
          />
        ),
      )}
      {openForm === NEW_TEMPLATE ? (
        <TemplateForm exercises={exercises} onClose={closeForm} />
      ) : (
        <Button
          label="New template"
          variant="secondary"
          onPress={() => {
            setOpenForm(NEW_TEMPLATE);
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
  actions: { flexDirection: "row", gap: SPACING.sm },
});
