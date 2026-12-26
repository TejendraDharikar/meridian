"use client";

import { useState } from "react";
import { BarChart } from "@/components/ui/bar-chart";
import { LoadError } from "@/components/ui/load-error";
import { SelectField } from "@/components/ui/select-field";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { useExerciseProgress } from "../api/use-gym";
import { measureFor, workoutBars } from "../progress-charts";
import type { Exercise, ExerciseProgress, ExerciseRecords } from "../types";
import { formatClock, formatDistance, formatSeconds, formatVolume, formatWeight } from "../units";

// The one-rep max is an estimate, so it is shown in whole kilograms.
const RECORD_LABELS: readonly {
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

function RecordTiles({
  records,
  isCardio,
}: Readonly<{ records: ExerciseRecords; isCardio: boolean }>) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {RECORD_LABELS.map(({ key, label, format }) => {
        const value = records[key];
        return value === null ? null : (
          <div key={key} className="rounded-2xl bg-background p-3 motion-safe:animate-pop-in">
            <dt className="text-sm text-ink/75">{label}</dt>
            <dd className="font-display text-lg font-bold">
              {/* A timed set of weights lasts seconds, a run minutes. */}
              {key === "longestSeconds" && !isCardio ? formatClock(value) : format(value)}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function ProgressBody({
  exercise,
  progress,
}: Readonly<{ exercise: Exercise; progress: ExerciseProgress }>) {
  if (progress.points.length === 0) {
    return <p className="text-center">Not trained yet. Add it to a workout to see it grow.</p>;
  }
  const measure = measureFor(exercise, progress.points);
  return (
    <>
      <RecordTiles records={progress.records} isCardio={exercise.kind === "CARDIO"} />
      <h3 className="font-semibold">{measure.title}</h3>
      <BarChart
        title={`${exercise.name}: ${measure.title.toLowerCase()}`}
        bars={workoutBars(progress.points, measure)}
        formatValue={measure.format}
        tickUnit={measure.tickUnit}
      />
    </>
  );
}

/** Records and a bar per workout for one exercise. */
export function ExerciseProgressPanel({ exercises }: Readonly<{ exercises: readonly Exercise[] }>) {
  const [chosenId, setChosenId] = useState<string>();
  // Falls back to the first exercise, also after the chosen one is deleted.
  const exercise = exercises.find(({ id }) => id === chosenId) ?? exercises[0];
  return (
    <section
      aria-labelledby="exercise-progress-heading"
      className="flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <h2 id="exercise-progress-heading" className="font-display text-xl font-bold">
        Exercise progress
      </h2>
      {exercise ? (
        <>
          <SelectField
            label="Exercise"
            value={exercise.id}
            onChange={(event) => {
              setChosenId(event.target.value);
            }}
          >
            {exercises.map(({ id, name }) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </SelectField>
          <LoadedProgress key={exercise.id} exercise={exercise} />
        </>
      ) : (
        <p className="text-center">Add an exercise first.</p>
      )}
    </section>
  );
}

function LoadedProgress({ exercise }: Readonly<{ exercise: Exercise }>) {
  const progress = useExerciseProgress(exercise.id);
  if (progress.data) return <ProgressBody exercise={exercise} progress={progress.data} />;
  if (progress.isError) {
    return (
      <LoadError onRetry={() => void progress.refetch()}>
        We could not load this exercise.
      </LoadError>
    );
  }
  return <LinesSkeleton label="Loading progress…" lines={4} />;
}
