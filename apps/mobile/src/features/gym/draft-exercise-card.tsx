import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { TextButton } from "@/components/text-button";
import { formatShortDate } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { recordBeatenBy } from "./records";
import { SetRow } from "./set-row";
import type { Exercise, ExerciseProgress } from "./types";
import { formatSet, parseSetFields, setFieldLabels, toSetFields } from "./units";
import { useExerciseProgress } from "./use-gym";
import type { ChangeDraft } from "./use-workout-draft";
import {
  addSet,
  changeSet,
  type DraftExercise,
  type DraftSet,
  plannedAmountOf,
  removeExercise,
  removeSet,
  startRest,
  suggestSets,
} from "./workout-draft";

interface DraftExerciseCardProps {
  exercise: Exercise;
  /** Its sets and the template's plan for them. */
  planned: DraftExercise;
  /** A saved workout being edited: no rest timer, and its own sets are already in the records. */
  isEditing: boolean;
  onChange: ChangeDraft;
}

function lastTimeText({ lastWorkout }: ExerciseProgress, kind: Exercise["kind"]): string {
  if (!lastWorkout) return "First time. Have a good one!";
  const sets = lastWorkout.sets.map((set) => formatSet(set, kind)).join(", ");
  return `Last time (${formatShortDate(lastWorkout.date)}): ${sets}`;
}

/** One exercise in the workout in progress, with last time's sets as suggestions. */
export function DraftExerciseCard({
  exercise,
  planned,
  isEditing,
  onChange,
}: Readonly<DraftExerciseCardProps>) {
  const { id, name, kind } = exercise;
  const { sets } = planned;
  const colors = useColors();
  const progress = useExerciseProgress(id);
  const lastSets = isEditing ? [] : (progress.data?.lastWorkout?.sets ?? []);
  const suggestions = suggestSets(
    sets,
    lastSets.map((set) => toSetFields(set, kind)),
    plannedAmountOf(planned, kind),
  );
  const labels = setFieldLabels(kind);

  const recordFor = (set: DraftSet) => {
    const parsed = isEditing ? null : parseSetFields(set, kind);
    return parsed ? recordBeatenBy(parsed, kind, progress.data?.records) : null;
  };

  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.title}>
          <Heading size="card">{name}</Heading>
        </View>
        <TextButton
          label="Remove"
          accessibilityLabel={`Remove ${name}`}
          onPress={() => {
            onChange((draft) => removeExercise(draft, id));
          }}
        />
      </View>
      {progress.data && !isEditing ? (
        <Text style={{ color: colors.inkMuted }}>{lastTimeText(progress.data, kind)}</Text>
      ) : null}
      <Text style={{ color: colors.inkMuted }}>
        {labels.amount} · {labels.load}
      </Text>
      {sets.map((set, index) => (
        <SetRow
          key={set.key}
          exerciseName={name}
          kind={kind}
          number={index + 1}
          set={set}
          suggestion={suggestions[index]}
          record={recordFor(set)}
          onChange={(changes) => {
            onChange((draft) => changeSet(draft, id, set.key, changes));
          }}
          onTick={(fields) => {
            onChange((draft) => {
              if (!fields) return changeSet(draft, id, set.key, { isDone: false });
              const ticked = changeSet(draft, id, set.key, { ...fields, isDone: true });
              return isEditing ? ticked : startRest(ticked, Date.now());
            });
          }}
          onRemove={() => {
            onChange((draft) => removeSet(draft, id, set.key));
          }}
        />
      ))}
      <View style={styles.footer}>
        <TextButton
          label="Add set"
          accessibilityLabel={`Add set of ${name}`}
          onPress={() => {
            onChange((draft) => addSet(draft, id));
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  title: { flex: 1 },
  footer: { flexDirection: "row" },
});
