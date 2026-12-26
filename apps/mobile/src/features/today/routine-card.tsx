import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { confirmDelete } from "@/components/entry-actions";
import { Notice } from "@/components/notice";
import { TextButton } from "@/components/text-button";
import { formatMinutes } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { RoutineForm } from "./routine-form";
import { describeWeekdays } from "./routine-labels";
import { useDeleteRoutine, usePauseRoutine, type Routine, type ShownDay } from "./use-routines";

const PAUSE_FAILED = "Could not save. Please try again.";
const DELETE_FAILED = "Could not delete the routine. Please try again.";

interface RoutineCardProps {
  routine: Routine;
  categoryName: string | undefined;
  day: ShownDay;
}

function RoutineDetails({ routine, categoryName }: Readonly<Omit<RoutineCardProps, "day">>) {
  const colors = useColors();
  const days = describeWeekdays(routine.weekdays);
  const minutes = routine.minutes > 0 ? formatMinutes(routine.minutes) : undefined;
  const about = [routine.isPaused ? "Paused" : undefined, days, minutes, categoryName]
    .filter(Boolean)
    .join(" · ");
  return (
    <View
      accessible
      accessibilityLabel={`${routine.title}, ${about}`}
      style={[styles.details, routine.isPaused && styles.quiet]}
    >
      <Text style={[styles.title, { color: colors.ink }]}>{routine.title}</Text>
      <Text style={{ color: colors.inkMuted }}>{about}</Text>
    </View>
  );
}

/** One routine: its days, minutes and category, with Edit, Pause or Resume, and Delete. */
export function RoutineCard({ routine, categoryName, day }: Readonly<RoutineCardProps>) {
  const pauseRoutine = usePauseRoutine(day);
  const deleteRoutine = useDeleteRoutine(day);
  const [isEditing, setIsEditing] = useState(false);
  const { title, isPaused } = routine;
  const pauseLabel = isPaused ? "Resume" : "Pause";

  if (isEditing) {
    return (
      <RoutineForm
        day={day}
        routine={routine}
        onClose={() => {
          setIsEditing(false);
        }}
      />
    );
  }
  return (
    <Card>
      <RoutineDetails routine={routine} categoryName={categoryName} />
      {pauseRoutine.isError ? (
        <Notice message={requestErrorMessage(pauseRoutine.error, PAUSE_FAILED)} />
      ) : null}
      {deleteRoutine.isError ? (
        <Notice message={requestErrorMessage(deleteRoutine.error, DELETE_FAILED)} />
      ) : null}
      <View style={styles.actions}>
        <TextButton
          label="Edit"
          accessibilityLabel={`Edit ${title}`}
          onPress={() => {
            setIsEditing(true);
          }}
        />
        <TextButton
          label={pauseLabel}
          accessibilityLabel={`${pauseLabel} ${title}`}
          isDisabled={pauseRoutine.isPending}
          onPress={() => {
            pauseRoutine.mutate({ routineId: routine.id, isPaused: !isPaused });
          }}
        />
        <TextButton
          label="Delete"
          accessibilityLabel={`Delete ${title}`}
          tone="danger"
          isDisabled={deleteRoutine.isPending}
          onPress={() => {
            confirmDelete(
              `Delete the ${title} routine?`,
              "Activities it already added stay.",
              () => {
                deleteRoutine.mutate(routine.id);
              },
            );
          }}
        />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  details: { gap: SPACING.xs },
  quiet: { opacity: 0.7 },
  title: { fontSize: 16, fontWeight: "600" },
  actions: { flexDirection: "row", marginLeft: -SPACING.sm },
});
