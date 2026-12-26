import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ChoiceGroup } from "@/components/choice-group";
import { TextButton } from "@/components/text-button";
import { SPACING, useColors } from "@/lib/theme";
import type { Exercise, MuscleGroup } from "./types";
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABELS } from "./labels";

interface ExerciseChooserProps {
  exercises: readonly Exercise[];
  /** Left out of the list, because they are already chosen. */
  hiddenIds?: ReadonlySet<string>;
  /** What a tap does, for screen readers: "Add" reads as "Add Squat". */
  verb: "Add" | "Show";
  onChoose: (exercise: Exercise) => void;
}

const NONE_HIDDEN: ReadonlySet<string> = new Set();
const LIST_MAX_HEIGHT = 260;

/** Exercises by muscle group: pick the group, then tap the exercise. */
export function ExerciseChooser({
  exercises,
  hiddenIds = NONE_HIDDEN,
  verb,
  onChoose,
}: Readonly<ExerciseChooserProps>) {
  const colors = useColors();
  const available = exercises.filter((exercise) => !hiddenIds.has(exercise.id));
  const groups = MUSCLE_GROUPS.filter((group) =>
    available.some((exercise) => exercise.muscleGroup === group),
  );
  const [chosenGroup, setChosenGroup] = useState<MuscleGroup>();
  // Falls back to the first group with something left in it.
  const group = groups.find((candidate) => candidate === chosenGroup) ?? groups[0];
  if (!group) return <Text style={{ color: colors.inkMuted }}>No more exercises to choose.</Text>;

  return (
    <View style={styles.chooser}>
      <ChoiceGroup
        label="Muscle group"
        choices={groups.map((value) => ({ value, label: MUSCLE_GROUP_LABELS[value] }))}
        value={group}
        onChange={setChosenGroup}
      />
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.list}>
        {available
          .filter((exercise) => exercise.muscleGroup === group)
          .map((exercise) => (
            <View key={exercise.id} style={[styles.row, { borderColor: colors.border }]}>
              <TextButton
                label={exercise.name}
                accessibilityLabel={`${verb} ${exercise.name}`}
                onPress={() => {
                  onChoose(exercise);
                }}
              />
            </View>
          ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  chooser: { gap: SPACING.sm },
  list: { maxHeight: LIST_MAX_HEIGHT },
  row: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth },
});
