"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { LinesSkeleton, ListSkeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { BodyView } from "@/features/body/components/body-view";
import { useApiClient } from "@/lib/api-client-context";
import { type CalendarDate, todayInTimeZone } from "@/lib/calendar-date";
import { gymQueries } from "../api/gym-queries";
import { useExercises, useGymTrend } from "../api/use-gym";
import { findNewRecords, type NewRecord } from "../records";
import type { Exercise, GymTrendLength, WorkoutDetails } from "../types";
import { useWorkoutDraft } from "../use-workout-draft";
import { draftFromWorkout, startDraft } from "../workout-draft";
import { ExerciseManager } from "./exercise-manager";
import { ExerciseProgressPanel } from "./exercise-progress-panel";
import { GymHero } from "./gym-hero";
import { SavedSummary } from "./saved-summary";
import { StartWorkout } from "./start-workout";
import { TrainingTrend } from "./training-trend";
import { WorkoutEditor } from "./workout-editor";
import { WorkoutHistory } from "./workout-history";

const VIEW_OPTIONS = [
  { value: "train", label: "Train" },
  { value: "progress", label: "Progress" },
  { value: "exercises", label: "Exercises" },
  { value: "body", label: "Body" },
] as const;
type GymView = (typeof VIEW_OPTIONS)[number]["value"];

// String values, because the choice is a radio group; mapped back to the number below.
const LENGTH_OPTIONS = [
  { value: "8", label: "8 weeks" },
  { value: "12", label: "12 weeks" },
  { value: "26", label: "6 months" },
] as const;
type LengthOption = (typeof LENGTH_OPTIONS)[number]["value"];
const LENGTH_BY_OPTION: Record<LengthOption, GymTrendLength> = { "8": 8, "12": 12, "26": 26 };
const HERO_WEEKS: GymTrendLength = 8;

interface GymViewProps {
  exercises: readonly Exercise[];
}

function TrainView({
  exercises,
  userId,
  today,
}: GymViewProps & Readonly<{ userId: string; today: CalendarDate }>) {
  const api = useApiClient();
  const queryClient = useQueryClient();
  const { draft, save, change } = useWorkoutDraft(userId);
  const [records, setRecords] = useState<readonly NewRecord[]>([]);
  const [isJustSaved, setIsJustSaved] = useState(false);
  const exerciseById = new Map(exercises.map((exercise) => [exercise.id, exercise]));

  const rememberRecords = (workout: WorkoutDetails) => {
    setRecords(
      findNewRecords(
        workout,
        exerciseById,
        (exerciseId) =>
          queryClient.getQueryData(gymQueries.progress(api, exerciseId).queryKey)?.records,
      ),
    );
  };

  return (
    <>
      {isJustSaved ? (
        <SavedSummary
          records={records}
          onClose={() => {
            setIsJustSaved(false);
          }}
        />
      ) : null}
      {draft ? (
        <WorkoutEditor
          key={draft.id}
          draft={draft}
          exercises={exercises}
          today={today}
          onChange={change}
          onSaving={rememberRecords}
          onSaved={() => {
            setIsJustSaved(!draft.isEditing);
            save(null);
          }}
          onDiscard={() => {
            save(null);
          }}
        />
      ) : (
        <StartWorkout
          exercises={exercises}
          onStart={(template) => {
            setIsJustSaved(false);
            save(startDraft(today, Date.now(), template));
          }}
        />
      )}
      {/* One workout is open at a time, so the one in progress is never replaced by an edit. */}
      {draft ? null : (
        <WorkoutHistory
          exerciseById={exerciseById}
          today={today}
          onEdit={(workout) => {
            setIsJustSaved(false);
            save(draftFromWorkout(workout, exerciseById, Date.now()));
          }}
        />
      )}
    </>
  );
}

function ProgressView({ exercises, today }: GymViewProps & Readonly<{ today: CalendarDate }>) {
  const [length, setLength] = useState<LengthOption>("8");
  const trend = useGymTrend(LENGTH_BY_OPTION[length]);
  return (
    <>
      <SegmentedChoice
        legend="Chart length"
        isLegendHidden
        name="gym-trend-length"
        options={LENGTH_OPTIONS}
        value={length}
        onChange={setLength}
        width="fill"
      />
      {trend.isPending ? <LinesSkeleton label="Loading charts…" lines={5} /> : null}
      {trend.isError ? (
        <LoadError onRetry={() => void trend.refetch()}>We could not load your charts.</LoadError>
      ) : null}
      {trend.data ? <TrainingTrend trend={trend.data} /> : null}
      <ExerciseProgressPanel exercises={exercises} today={today} />
    </>
  );
}

/** Gym: train and look back, see progress in charts, manage exercises, and follow the body. */
export function GymScreen() {
  const currentUser = useCurrentUser();
  const exercises = useExercises();
  const heroTrend = useGymTrend(HERO_WEEKS);
  const [view, setView] = useState<GymView>("train");
  // ProtectedShell renders this only after the user has loaded.
  if (!currentUser.data) return null;
  const { id: userId, timeZone } = currentUser.data;

  return (
    <div data-area="gym" className="flex flex-col gap-6">
      <GymHero trend={heroTrend.data} />
      <SegmentedChoice
        legend="Gym views"
        isLegendHidden
        name="gym-view"
        options={VIEW_OPTIONS}
        value={view}
        onChange={setView}
        width="fill"
      />
      {view === "body" ? (
        // Apart from the exercises, so it also opens when they could not load.
        <div className="flex flex-col gap-6 motion-safe:animate-rise-in">
          <BodyView today={todayInTimeZone(timeZone)} />
        </div>
      ) : null}
      {view !== "body" && exercises.isPending ? <ListSkeleton label="Loading exercises…" /> : null}
      {view !== "body" && exercises.isError && !exercises.data ? (
        <LoadError onRetry={() => void exercises.refetch()}>
          We could not load your exercises.
        </LoadError>
      ) : null}
      {view !== "body" && exercises.data ? (
        // Keyed by view so each one rises in when it is chosen.
        <div key={view} className="flex flex-col gap-6 motion-safe:animate-rise-in">
          {view === "train" ? (
            <TrainView
              exercises={exercises.data}
              userId={userId}
              today={todayInTimeZone(timeZone)}
            />
          ) : null}
          {view === "progress" ? (
            <ProgressView exercises={exercises.data} today={todayInTimeZone(timeZone)} />
          ) : null}
          {view === "exercises" ? <ExerciseManager exercises={exercises.data} /> : null}
        </div>
      ) : null}
    </div>
  );
}
