import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BarChart } from "@/components/bar-chart";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { useBodyWeight } from "@/features/body/use-body-metrics";
import type { CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { ExerciseChooser } from "./exercise-chooser";
import { measureFor, workoutBars } from "./progress-charts";
import type { Exercise, ExerciseRecords } from "./types";
import {
  formatDistance,
  formatSeconds,
  formatVolume,
  formatWeight,
  GRAMS_PER_KILOGRAM,
} from "./units";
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

function RecordRow({ label, value }: Readonly<{ label: string; value: string }>) {
  const colors = useColors();
  return (
    <View accessible accessibilityLabel={`${label} ${value}`} style={styles.record}>
      <Text style={{ color: colors.inkMuted }}>{label}</Text>
      <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
    </View>
  );
}

function RecordList({
  records,
  bodyWeightKg,
}: Readonly<{ records: ExerciseRecords; bodyWeightKg: number | undefined }>) {
  const { bestOneRepMaxGrams } = records;
  return (
    <>
      {RECORDS.map(({ key, label, format }) => {
        const value = records[key];
        return value === null ? null : <RecordRow key={key} label={label} value={format(value)} />;
      })}
      {bestOneRepMaxGrams !== null && bodyWeightKg !== undefined ? (
        <RecordRow
          label="One-rep max for your weight"
          value={`${(bestOneRepMaxGrams / GRAMS_PER_KILOGRAM / bodyWeightKg).toFixed(2)}×`}
        />
      ) : null}
    </>
  );
}

function LoadedProgress({
  exercise,
  bodyWeightKg,
}: Readonly<{ exercise: Exercise; bodyWeightKg: number | undefined }>) {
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
      <RecordList
        records={data.records}
        // Weight on a bodyweight exercise is extra, so comparing only that would mislead.
        bodyWeightKg={exercise.kind === "STRENGTH" ? bodyWeightKg : undefined}
      />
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
export function ExerciseProgressPanel({
  exercises,
  today,
}: Readonly<{ exercises: readonly Exercise[]; today: CalendarDate }>) {
  const bodyWeightKg = useBodyWeight(today);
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
      <LoadedProgress key={exercise.id} exercise={exercise} bodyWeightKg={bodyWeightKg} />
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  title: { flex: 1 },
  record: { flexDirection: "row", justifyContent: "space-between", gap: SPACING.sm },
  value: { fontSize: 16, fontWeight: "600" },
});
