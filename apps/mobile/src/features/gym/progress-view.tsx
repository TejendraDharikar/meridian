import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { BarChart } from "@/components/bar-chart";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import type { CalendarDate } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { ExerciseProgressPanel } from "./exercise-progress-panel";
import { MUSCLE_GROUP_LABELS } from "./labels";
import { weekBars } from "./progress-charts";
import type { Exercise, GymTrend, GymTrendLength } from "./types";
import { formatVolume, GRAMS_PER_KILOGRAM } from "./units";
import { useGymTrend } from "./use-gym";

const LOAD_FAILED = "Could not load your charts. Pull down to try again.";
const PERCENT = 100;

// Text values, as ChoiceGroup asks; mapped back to the number below.
const LENGTH_CHOICES = [
  { value: "8", label: "8 weeks" },
  { value: "12", label: "12 weeks" },
  { value: "26", label: "6 months" },
] as const;
type LengthChoice = (typeof LENGTH_CHOICES)[number]["value"];
const LENGTH_BY_CHOICE: Record<LengthChoice, GymTrendLength> = { "8": 8, "12": 12, "26": 26 };

function counted(count: number, noun: string): string {
  return `${String(count)} ${noun}${count === 1 ? "" : "s"}`;
}

/** Sets per muscle group as horizontal bars, most trained first, each labelled with its count. */
function MuscleGroupBars({ groups }: Readonly<{ groups: GymTrend["muscleGroups"] }>) {
  const colors = useColors();
  const most = groups[0]?.sets ?? 1;
  return groups.map(({ muscleGroup, sets }) => {
    const name = MUSCLE_GROUP_LABELS[muscleGroup];
    return (
      <View
        key={muscleGroup}
        accessible
        accessibilityLabel={`${name}, ${counted(sets, "set")}`}
        style={styles.group}
      >
        <View style={styles.groupText}>
          <Text style={{ color: colors.ink }}>{name}</Text>
          <Text style={{ color: colors.inkMuted }}>{counted(sets, "set")}</Text>
        </View>
        <View style={[styles.track, { backgroundColor: colors.border }]}>
          <View
            style={[
              styles.fill,
              { backgroundColor: colors.chartPrimary, width: `${(sets / most) * PERCENT}%` },
            ]}
          />
        </View>
      </View>
    );
  });
}

/** Volume and workouts per week, and which muscles got the sets. */
function TrainingTrend({ trend }: Readonly<{ trend: GymTrend }>) {
  const colors = useColors();
  if (trend.weeks.every((week) => week.workouts === 0)) {
    return <Text style={{ color: colors.inkMuted }}>No workouts in these weeks yet.</Text>;
  }
  return (
    <>
      <Card>
        <Heading size="card">Weight lifted</Heading>
        <BarChart
          title="Weight lifted per week"
          bars={weekBars(trend.weeks, (week) => week.volumeGrams)}
          formatValue={formatVolume}
          tickUnit={GRAMS_PER_KILOGRAM}
        />
      </Card>
      <Card>
        <Heading size="card">Workouts</Heading>
        <BarChart
          title="Workouts per week"
          bars={weekBars(trend.weeks, (week) => week.workouts)}
          formatValue={(count) => counted(count, "workout")}
          formatTick={String}
        />
      </Card>
      <Card>
        <Heading size="card">Sets per muscle group</Heading>
        <MuscleGroupBars groups={trend.muscleGroups} />
      </Card>
    </>
  );
}

/** The Progress view: weekly charts, then one exercise's records and progress. */
export function ProgressView({
  exercises,
  today,
}: Readonly<{ exercises: readonly Exercise[]; today: CalendarDate }>) {
  const colors = useColors();
  const [length, setLength] = useState<LengthChoice>("8");
  const trend = useGymTrend(LENGTH_BY_CHOICE[length]);
  return (
    <View style={styles.view}>
      <ChoiceGroup
        label="Chart length"
        choices={LENGTH_CHOICES}
        value={length}
        onChange={setLength}
      />
      {trend.error ? <Notice message={requestErrorMessage(trend.error, LOAD_FAILED)} /> : null}
      {trend.isPending ? <Text style={{ color: colors.inkMuted }}>Loading…</Text> : null}
      {trend.data ? <TrainingTrend trend={trend.data} /> : null}
      <Heading>Exercise progress</Heading>
      <ExerciseProgressPanel exercises={exercises} today={today} />
    </View>
  );
}

const styles = StyleSheet.create({
  view: { gap: SPACING.md },
  group: { gap: SPACING.xs },
  groupText: { flexDirection: "row", justifyContent: "space-between" },
  track: { height: 10, borderRadius: 5, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5 },
});
