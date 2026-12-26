import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import type { CalendarDate } from "@/lib/dates";
import { SPACING } from "@/lib/theme";
import { findNewRecords, type NewRecord } from "./records";
import { SavedSummary } from "./saved-summary";
import { StartWorkout } from "./start-workout";
import type { Exercise, ExerciseProgress, WorkoutDetails } from "./types";
import { gymKeys } from "./use-gym";
import type { ChangeDraft } from "./use-workout-draft";
import { draftFromWorkout, startDraft, type WorkoutDraft } from "./workout-draft";
import { WorkoutEditor } from "./workout-editor";
import { WorkoutHistory } from "./workout-history";

interface TrainViewProps {
  exercises: readonly Exercise[];
  today: CalendarDate;
  draft: WorkoutDraft | null;
  onSaveDraft: (draft: WorkoutDraft | null) => void;
  onChangeDraft: ChangeDraft;
}

/** The Train view: the workout in progress, or a way to start one and the history. */
export function TrainView(props: Readonly<TrainViewProps>) {
  const { exercises, today, draft, onSaveDraft, onChangeDraft } = props;
  const queryClient = useQueryClient();
  const [records, setRecords] = useState<readonly NewRecord[]>([]);
  const [isJustDone, setIsJustDone] = useState(false);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const rememberRecords = (workout: WorkoutDetails) => {
    setRecords(
      findNewRecords(
        workout,
        exerciseById,
        (exerciseId) =>
          queryClient.getQueryData<ExerciseProgress>(gymKeys.progress(exerciseId))?.records,
      ),
    );
  };

  // One workout is open at a time, so the one in progress is never replaced by an edit.
  if (draft) {
    return (
      <WorkoutEditor
        key={draft.id}
        draft={draft}
        exercises={exercises}
        today={today}
        onChange={onChangeDraft}
        onSaving={rememberRecords}
        onSaved={() => {
          setIsJustDone(!draft.isEditing);
          onSaveDraft(null);
        }}
        onDiscard={() => {
          onSaveDraft(null);
        }}
      />
    );
  }
  return (
    <View style={styles.view}>
      {isJustDone ? (
        <SavedSummary
          records={records}
          onClose={() => {
            setIsJustDone(false);
          }}
        />
      ) : null}
      <StartWorkout
        exercises={exercises}
        onStart={(template) => {
          setIsJustDone(false);
          onSaveDraft(startDraft(today, Date.now(), template));
        }}
      />
      <WorkoutHistory
        exerciseById={exerciseById}
        today={today}
        onEdit={(workout) => {
          setIsJustDone(false);
          onSaveDraft(draftFromWorkout(workout, exerciseById, Date.now()));
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ view: { gap: SPACING.lg } });
