import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BarChart } from "@/components/bar-chart";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { ExerciseChooser } from "./exercise-chooser";
import { measureFor, workoutBars } from "./progress-charts";
import type { Exercise, ExerciseRecords } from "./types";
import { formatDistance, formatSeconds, formatVolume, formatWeight } from "./units";
import { useExerciseProgress } from "./use-gym";

const LOAD_FAILED = "Could not load this exercise. Pull down to try again.";

// The one-rep max is an estimate, so it is shown in whole kilograms.
const RECORDS: readonly {
  key: keyof ExerciseRecords;
  label: string;
  format: (value: number) => string;
}[] = [
  { key: "heaviestWeightGrams", label: "Heaviest", format: formatWeight },
  { key: "bestOneRepMaxGrams", label: "Estimated one-rep max", format: formatVolume },
  { key: "mostReps", label: "Most reps", format: String },
  { key: "farthestMeters", label: "Farthest", format: formatDistance },
  { key: "longestSeconds", label: "Longest", format: formatSeconds },
];

function RecordList({ records }: Readonly<{ records: ExerciseRecords }>) {
  const colors = useColors();
  return RECORDS.map(({ key, label, format }) => {
    const value = records[key];
    return value === null ? null : (
      <View
        key={key}
        accessible
        accessibilityLabel={`${label} ${format(value)}`}
        style={styles.record}
      >
        <Text style={{ color: colors.inkMuted }}>{label}</Text>
        <Text style={[styles.value, { color: colors.ink }]}>{format(value)}</Text>
      </View>
    );
  });
}

function LoadedProgress({ exercise }: Readonly<{ exercise: Exercise }>) {
  const colors = useColors();
  const { data, error } = useExerciseProgress(exercise.id);
  if (!data) {
    return error ? (
      <Notice message={requestErrorMessage(error, LOAD_FAILED)} />
    ) : (
      <Text style={{ color: colors.inkMuted }}>Loading…</Text>
    );
  }
  if (data.points.length === 0) {
    return (
      <Text style={{ color: colors.inkMuted }}>
        Not trained yet. Add it to a workout to see it grow.
      </Text>
    );
  }
  const measure = measureFor(exercise, data.points);
  return (
    <>
      <RecordList records={data.records} />
      <Text style={[styles.value, { color: colors.ink }]}>{measure.title}</Text>
      <BarChart
        title={`${exercise.name}: ${measure.title.toLowerCase()}`}
        bars={workoutBars(data.points, measure)}
        formatValue={measure.format}
        tickUnit={measure.tickUnit}
      />
    </>
  );
}

/** Records and a bar per workout for one exercise. */
export function ExerciseProgressPanel({ exercises }: Readonly<{ exercises: readonly Exercise[] }>) {
  const [chosenId, setChosenId] = useState<string>();
  const [isChoosing, setIsChoosing] = useState(false);
  // Falls back to the first exercise, also after the chosen one is deleted.
  const exercise = exercises.find(({ id }) => id === chosenId) ?? exercises[0];
  if (!exercise) return null;
  return (
    <Card>
      <View style={styles.header}>
        <View style={styles.title}>
          <Heading size="card">{exercise.name}</Heading>
        </View>
        <TextButton
          label={isChoosing ? "Close" : "Change"}
          accessibilityLabel={isChoosing ? "Close the exercise list" : "Change exercise"}
          onPress={() => {
            setIsChoosing(!isChoosing);
          }}
        />
      </View>
      {isChoosing ? (
        <ExerciseChooser
          verb="Show"
          exercises={exercises}
          onChoose={(exerciseId) => {
            setChosenId(exerciseId);
            setIsChoosing(false);
          }}
        />
      ) : null}
      <LoadedProgress key={exercise.id} exercise={exercise} />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  title: { flex: 1 },
  record: { flexDirection: "row", justifyContent: "space-between", gap: SPACING.sm },
  value: { fontSize: 16, fontWeight: "600" },
});
