import { useEffect, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ChoiceGroup } from "@/components/choice-group";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { OfflineNotice } from "@/components/offline-notice";
import { BodyView } from "@/features/body/body-view";
import { useInvalidateBodyProfile } from "@/features/body/use-body-profile";
import { useInvalidateMetrics } from "@/features/metrics/use-metrics";
import { WaitingSaves } from "@/features/offline/waiting-saves";
import { useRestAlarm } from "@/features/reminders/use-reminders";
import { useToday } from "@/features/today/use-today";
import { requestErrorMessage } from "@/lib/problem";
import { SPACING, useColors } from "@/lib/theme";
import { ExercisesView } from "./exercises-view";
import { GymWeek } from "./gym-week";
import { ProgressView } from "./progress-view";
import { RestBar } from "./rest-timer";
import { TrainView } from "./train-view";
import type { GymTrendLength } from "./types";
import { useExercises, useGymTrend, useInvalidateGym } from "./use-gym";
import { useWorkoutDraft } from "./use-workout-draft";

const LOAD_FAILED = "Could not load your gym. Pull down to try again.";
const WEEKS_FOR_STREAK: GymTrendLength = 26;

const VIEW_CHOICES = [
  { value: "train", label: "Train" },
  { value: "progress", label: "Progress" },
  { value: "exercises", label: "Exercises" },
  { value: "body", label: "Body" },
] as const;
type GymView = (typeof VIEW_CHOICES)[number]["value"];

/** Gym: train and look back, see progress in charts, manage exercises, and follow your body. */
export function GymScreen() {
  const colors = useColors();
  const today = useToday();
  const exercises = useExercises();
  const trend = useGymTrend(WEEKS_FOR_STREAK);
  const invalidateGym = useInvalidateGym();
  const invalidateMetrics = useInvalidateMetrics();
  const invalidateBodyProfile = useInvalidateBodyProfile();
  const { draft, save, change } = useWorkoutDraft();
  useRestAlarm(draft === undefined ? undefined : (draft?.restEndsAt ?? null));
  const [view, setView] = useState<GymView>("train");
  const scrollView = useRef<ScrollViewInstance>(null);
  const draftId = draft?.id;
  // Opening or closing a workout swaps the page's content. Start at its top, where the editor
  // begins and where a finished workout is celebrated.
  useEffect(() => {
    scrollView.current?.scrollTo({ y: 0, animated: false });
  }, [draftId]);
  const error = exercises.error ?? trend.error;
  // The draft is read from the phone in a moment; until then, starting one would replace it.
  const isReady = exercises.data !== undefined && today !== undefined && draft !== undefined;

  return (
    <SafeAreaView
      edges={["top", "left", "right"]}
      style={[styles.screen, { backgroundColor: colors.background }]}
    >
      <KeyboardAvoidingView behavior="padding" style={styles.screen}>
        <ScrollView
          ref={scrollView}
          contentContainerStyle={styles.content}
          // Without this, the first tap on a tick only closes the keyboard.
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={exercises.isRefetching || trend.isRefetching}
              onRefresh={() => {
                void invalidateGym();
                void invalidateMetrics();
                void invalidateBodyProfile();
              }}
            />
          }
        >
          <Heading size="screen">Gym</Heading>
          <OfflineNotice />
          <WaitingSaves />
          {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
          {trend.data ? <GymWeek trend={trend.data} /> : null}
          <ChoiceGroup label="Show" choices={VIEW_CHOICES} value={view} onChange={setView} />
          {isReady && view === "train" ? (
            <TrainView
              exercises={exercises.data}
              today={today}
              draft={draft}
              onSaveDraft={save}
              onChangeDraft={change}
            />
          ) : null}
          {isReady && view === "progress" ? (
            <ProgressView exercises={exercises.data} today={today} />
          ) : null}
          {isReady && view === "exercises" ? <ExercisesView exercises={exercises.data} /> : null}
          {isReady && view === "body" ? <BodyView today={today} /> : null}
          {isReady || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
        </ScrollView>
        {draft?.restEndsAt ? (
          <RestBar
            // A new rest starts a new countdown, so it vibrates again at the end.
            key={draft.restEndsAt}
            endsAt={draft.restEndsAt}
            seconds={draft.restSeconds}
            onClose={() => {
              change((current) => ({ ...current, restEndsAt: null }));
            }}
          />
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: SPACING.lg, gap: SPACING.md },
});
