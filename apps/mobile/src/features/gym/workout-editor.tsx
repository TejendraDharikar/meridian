import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { Button } from "@/components/button";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { PeriodSwitcher } from "@/components/period-switcher";
import { TextField } from "@/components/text-field";
import { addDays, type CalendarDate, describeDay, formatMinutes } from "@/lib/dates";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { useNow } from "@/lib/use-now";
import { DraftExerciseCard } from "./draft-exercise-card";
import { ExerciseChooser } from "./exercise-chooser";
import { RestChoice } from "./rest-timer";
import type { Exercise, WorkoutDetails } from "./types";
import { useReplaceWorkout } from "./use-gym";
import type { ChangeDraft } from "./use-workout-draft";
import { useFinishWorkout } from "./use-workout-writes";
import {
  addExercise,
  countDoneSets,
  draftMinutes,
  elapsedMinutes,
  hasInvalidDoneSet,
  MAX_EXERCISES,
  MAX_NOTES_LENGTH,
  MAX_WORKOUT_NAME_LENGTH,
  toWorkoutDetails,
  type WorkoutDraft,
} from "./workout-draft";

const SAVE_FAILED = "Could not save. Your workout is still on this phone, so you can try again.";

interface WorkoutEditorProps {
  draft: WorkoutDraft;
  exercises: readonly Exercise[];
  today: CalendarDate;
  onChange: ChangeDraft;
  /** Called just before saving, while the records are still the old ones. */
  onSaving: (workout: WorkoutDetails) => void;
  onSaved: () => void;
  onDiscard: () => void;
}

/** Why the draft cannot be saved yet, or null when it can. */
function findProblem(
  draft: WorkoutDraft,
  exerciseById: ReadonlyMap<string, Exercise>,
  now: number,
): string | null {
  if (countDoneSets(draft) === 0) return "Tick at least one set first.";
  if (hasInvalidDoneSet(draft, exerciseById)) return "Fix the sets marked in red first.";
  if (draftMinutes(draft, now) === null) return "Enter the minutes as a whole number.";
  return null;
}

function Elapsed({ draft }: Readonly<{ draft: WorkoutDraft }>) {
  const colors = useColors();
  const done = countDoneSets(draft);
  return (
    <Text style={{ color: colors.inkMuted }}>
      {formatMinutes(elapsedMinutes(draft, useNow()))} · {done} {done === 1 ? "set" : "sets"} done ·
      kept on this phone
    </Text>
  );
}

function confirmDiscard(onDiscard: () => void): void {
  Alert.alert("Discard this workout?", "Its sets will not be saved.", [
    { text: "Keep going", style: "cancel" },
    { text: "Discard", style: "destructive", onPress: onDiscard },
  ]);
}

/** The workout in progress, or a saved one being edited. */
export function WorkoutEditor(props: Readonly<WorkoutEditorProps>) {
  const { draft, exercises, today, onChange, onSaving, onSaved, onDiscard } = props;
  const finishWorkout = useFinishWorkout();
  const replaceWorkout = useReplaceWorkout();
  const save = draft.isEditing ? replaceWorkout : finishWorkout;
  const [problem, setProblem] = useState<string | null>(null);
  const [isChoosing, setIsChoosing] = useState(false);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const setField = (changes: Partial<WorkoutDraft>) => {
    onChange((current) => ({ ...current, ...changes }));
  };

  const finish = () => {
    const now = Date.now();
    const found = findProblem(draft, exerciseById, now);
    setProblem(found);
    if (found) return;
    const body = toWorkoutDetails(draft, exerciseById, draftMinutes(draft, now) ?? 0);
    onSaving(body);
    if (draft.isEditing) {
      replaceWorkout.mutate({ workoutId: draft.id, body }, { onSuccess: onSaved });
    } else {
      finishWorkout.save({ id: draft.id, ...body }, { onDone: onSaved });
    }
  };

  return (
    <View style={styles.editor}>
      <Heading>{draft.isEditing ? "Edit workout" : "Workout in progress"}</Heading>
      {draft.isEditing ? null : <Elapsed draft={draft} />}
      <TextField
        label="Workout name"
        value={draft.name}
        maxLength={MAX_WORKOUT_NAME_LENGTH}
        onChangeText={(name) => {
          setField({ name });
        }}
      />
      <PeriodSwitcher
        isCompact
        label={describeDay(draft.date, today)}
        previousLabel="Workout a day earlier"
        nextLabel="Workout a day later"
        isNextDisabled={draft.date >= today}
        onPrevious={() => {
          setField({ date: addDays(draft.date, -1) });
        }}
        onNext={() => {
          setField({ date: addDays(draft.date, 1) });
        }}
      />
      {draft.isEditing ? null : <RestChoice restSeconds={draft.restSeconds} onChange={onChange} />}
      {draft.exercises.map((planned) => {
        const { exerciseId } = planned;
        const exercise = exerciseById.get(exerciseId);
        // Missing only when it was deleted on another device meanwhile.
        return exercise ? (
          <DraftExerciseCard
            key={exerciseId}
            exercise={exercise}
            planned={planned}
            isEditing={draft.isEditing}
            onChange={onChange}
          />
        ) : null;
      })}
      {isChoosing ? (
        <ExerciseChooser
          verb="Add"
          exercises={exercises}
          hiddenIds={new Set(draft.exercises.map((exercise) => exercise.exerciseId))}
          onChoose={(exerciseId) => {
            setIsChoosing(false);
            onChange((current) => addExercise(current, exerciseId));
          }}
        />
      ) : (
        <Button
          label="Add exercise"
          variant="secondary"
          isDisabled={draft.exercises.length >= MAX_EXERCISES}
          onPress={() => {
            setIsChoosing(true);
          }}
        />
      )}
      <TextField
        label="Minutes"
        value={draft.minutes}
        placeholder={draft.isEditing ? "" : "Counted for you"}
        keyboardType="number-pad"
        onChangeText={(minutes) => {
          setField({ minutes });
        }}
      />
      <TextField
        label="Notes (optional)"
        value={draft.notes}
        maxLength={MAX_NOTES_LENGTH}
        multiline
        onChangeText={(notes) => {
          setField({ notes });
        }}
      />
      {problem ? <Notice message={problem} /> : null}
      {save.isError && !problem ? (
        <Notice message={requestErrorMessage(save.error, SAVE_FAILED)} />
      ) : null}
      <Button
        label={draft.isEditing ? "Save changes" : "Finish workout"}
        pendingLabel="Saving…"
        isPending={save.isPending}
        onPress={finish}
      />
      <Button
        label={draft.isEditing ? "Cancel" : "Discard"}
        variant="secondary"
        onPress={() => {
          if (draft.isEditing) onDiscard();
          else confirmDiscard(onDiscard);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({ editor: { gap: SPACING.md } });
