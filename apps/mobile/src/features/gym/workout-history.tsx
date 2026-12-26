import { StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { type CalendarDate, describeDay, formatMinutes } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import type { Exercise, Workout } from "./types";
import { formatSet, formatVolume } from "./units";
import { useDeleteWorkout, useWorkouts } from "./use-gym";
import { useWaitingWorkouts } from "./use-workout-writes";

const LOAD_FAILED = "Could not load your workouts. Pull down to try again.";
const DELETE_FAILED = "Could not delete the workout. Please try again.";

function workoutSummary(workout: Workout, today: CalendarDate): string {
  return [
    describeDay(workout.date, today),
    workout.minutes > 0 ? formatMinutes(workout.minutes) : null,
    workout.volumeGrams > 0 ? `${formatVolume(workout.volumeGrams)} lifted` : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

interface WorkoutCardProps {
  workout: Workout;
  exerciseById: ReadonlyMap<string, Exercise>;
  today: CalendarDate;
  onEdit: () => void;
  onDelete: () => void;
}

function WorkoutCard(props: Readonly<WorkoutCardProps>) {
  const { workout, exerciseById, today, onEdit, onDelete } = props;
  const colors = useColors();
  const name = `${workout.name}, ${describeDay(workout.date, today)}`;
  return (
    <Card>
      <Heading size="card">{workout.name}</Heading>
      <Text style={{ color: colors.inkMuted }}>{workoutSummary(workout, today)}</Text>
      {workout.exercises.map(({ exerciseId, sets }) => {
        const exercise = exerciseById.get(exerciseId);
        return exercise ? (
          <Text key={exerciseId} style={{ color: colors.ink }}>
            <Text style={styles.exercise}>{exercise.name}</Text>{" "}
            {sets.map((set) => formatSet(set, exercise.kind)).join(", ")}
          </Text>
        ) : null;
      })}
      {workout.notes ? <Text style={{ color: colors.ink }}>{workout.notes}</Text> : null}
      <View style={styles.actions}>
        <TextButton label="Edit" accessibilityLabel={`Edit ${name}`} onPress={onEdit} />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${name}`}
          tone="danger"
          onPress={() => {
            confirmDelete(
              `Delete ${workout.name}?`,
              "Its sets no longer count towards your records.",
              onDelete,
            );
          }}
        />
      </View>
    </Card>
  );
}

/** Finished workouts still on the phone, shown above the ones the server has. */
function WaitingWorkouts({
  savedIds,
  today,
}: Readonly<{ savedIds: ReadonlySet<string>; today: CalendarDate }>) {
  const colors = useColors();
  const waiting = useWaitingWorkouts().filter((workout) => !savedIds.has(workout.id));
  return waiting.map(({ id, name, date, setCount }) => (
    <Card key={id}>
      <Heading size="card">{name}</Heading>
      <Text style={{ color: colors.inkMuted }}>
        {describeDay(date, today)} · {setCount} {setCount === 1 ? "set" : "sets"} · Waiting to send
      </Text>
    </Card>
  ));
}

interface WorkoutHistoryProps {
  exerciseById: ReadonlyMap<string, Exercise>;
  today: CalendarDate;
  onEdit: (workout: Workout) => void;
}

/** Past workouts, newest first, ten at a time. */
export function WorkoutHistory({ exerciseById, today, onEdit }: Readonly<WorkoutHistoryProps>) {
  const colors = useColors();
  const query = useWorkouts();
  const deleteWorkout = useDeleteWorkout();
  const workouts = query.data?.pages.flatMap((page) => page.items);

  return (
    <View style={styles.section}>
      <Heading>History</Heading>
      {query.error ? <Notice message={requestErrorMessage(query.error, LOAD_FAILED)} /> : null}
      {deleteWorkout.isError ? (
        <Notice message={requestErrorMessage(deleteWorkout.error, DELETE_FAILED)} />
      ) : null}
      <WaitingWorkouts savedIds={new Set(workouts?.map((workout) => workout.id))} today={today} />
      {workouts?.map((workout) => (
        <WorkoutCard
          key={workout.id}
          workout={workout}
          exerciseById={exerciseById}
          today={today}
          onEdit={() => {
            onEdit(workout);
          }}
          onDelete={() => {
            deleteWorkout.mutate(workout.id);
          }}
        />
      ))}
      {workouts?.length === 0 ? (
        <Text style={{ color: colors.inkMuted }}>
          No workouts yet. Start one and tick each set as you go.
        </Text>
      ) : null}
      {query.hasNextPage ? (
        <Button
          label="Show more"
          variant="secondary"
          pendingLabel="Loading…"
          isPending={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.sm },
  exercise: { fontWeight: "600" },
  actions: { flexDirection: "row", gap: SPACING.sm },
});
