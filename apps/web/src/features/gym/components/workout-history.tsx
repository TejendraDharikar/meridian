"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { LoadError } from "@/components/ui/load-error";
import { RowActions } from "@/components/ui/row-actions";
import { ListSkeleton } from "@/components/ui/skeleton";
import { CARD_LIFT_CLASSES, CARD_TILT_DEGREES, tiltTowardsPointer } from "@/lib/tilt";
import { type CalendarDate, formatShortDate } from "@/lib/calendar-date";
import { formatMinutes } from "@/lib/duration";
import { useDeleteWorkout, useWorkouts } from "../api/use-gym";
import type { Exercise, Workout } from "../types";
import { formatSet, formatVolume } from "../units";

interface WorkoutCardProps {
  workout: Workout;
  exerciseById: ReadonlyMap<string, Exercise>;
  today: CalendarDate;
  onEdit: () => void;
}

function workoutSummary(workout: Workout, today: CalendarDate): string {
  return [
    workout.date === today ? "Today" : formatShortDate(workout.date),
    workout.minutes > 0 ? formatMinutes(workout.minutes) : null,
    workout.volumeGrams > 0 ? `${formatVolume(workout.volumeGrams)} lifted` : null,
  ]
    .filter((part) => part !== null)
    .join(" · ");
}

function WorkoutCard({ workout, exerciseById, today, onEdit }: WorkoutCardProps) {
  const deleteWorkout = useDeleteWorkout();
  const [isDeleting, setIsDeleting] = useState(false);
  const name = `${workout.name} on ${formatShortDate(workout.date)}`;

  if (isDeleting) {
    return (
      <DeleteConfirmation
        label={`Delete ${name}?`}
        isPending={deleteWorkout.isPending}
        errorMessage={deleteWorkout.isError ? "Could not delete it. Please try again." : undefined}
        onConfirm={() => {
          deleteWorkout.mutate({ params: { path: { workoutId: workout.id } } });
        }}
        onCancel={() => {
          deleteWorkout.reset();
          setIsDeleting(false);
        }}
      >
        Delete {name}? Its sets no longer count towards your records.
      </DeleteConfirmation>
    );
  }
  return (
    <article aria-label={name} className="flex flex-col gap-2">
      <div>
        <h3 className="font-display text-lg font-bold break-words">{workout.name}</h3>
        <p className="text-sm text-ink/75">{workoutSummary(workout, today)}</p>
      </div>
      <ul className="flex flex-col gap-1 text-sm">
        {workout.exercises.map(({ exerciseId, sets }) => {
          const exercise = exerciseById.get(exerciseId);
          if (!exercise) return null;
          return (
            <li key={exerciseId}>
              <span className="font-semibold">{exercise.name}</span>{" "}
              <span className="text-ink/75">
                {sets.map((set) => formatSet(set, exercise.kind)).join(", ")}
              </span>
            </li>
          );
        })}
      </ul>
      {workout.notes ? <p className="text-sm break-words">{workout.notes}</p> : null}
      <RowActions
        className="-ml-3"
        editLabel={`Edit ${name}`}
        deleteLabel={`Delete ${name}`}
        onEdit={onEdit}
        onDelete={() => {
          setIsDeleting(true);
        }}
      />
    </article>
  );
}

interface WorkoutHistoryProps {
  exerciseById: ReadonlyMap<string, Exercise>;
  today: CalendarDate;
  onEdit: (workout: Workout) => void;
}

/** Past workouts, newest first, ten at a time. */
export function WorkoutHistory({ exerciseById, today, onEdit }: WorkoutHistoryProps) {
  const query = useWorkouts();
  const workouts = query.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <section aria-labelledby="workout-history-heading" className="flex flex-col gap-3">
      <h2 id="workout-history-heading" className="font-display text-xl font-bold">
        History
      </h2>
      {query.isPending ? <ListSkeleton label="Loading workouts…" /> : null}
      {query.isError ? (
        <LoadError onRetry={() => void query.refetch()}>We could not load your workouts.</LoadError>
      ) : null}
      {query.data && workouts.length === 0 ? (
        <p className="rounded-3xl bg-surface p-6 text-center shadow-sm">
          No workouts yet. Start one above, tick each set as you go, and it will show up here.
        </p>
      ) : null}
      {workouts.length > 0 ? (
        <ul aria-label="Workouts" className="flex flex-col gap-3">
          {workouts.map((workout) => (
            <li
              key={workout.id}
              {...tiltTowardsPointer(CARD_TILT_DEGREES)}
              className={`tilt-3d rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-row-in ${CARD_LIFT_CLASSES}`}
            >
              <WorkoutCard
                workout={workout}
                exerciseById={exerciseById}
                today={today}
                onEdit={() => {
                  onEdit(workout);
                }}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {query.hasNextPage ? (
        <Button
          variant="secondary"
          className="self-center"
          isPending={query.isFetchingNextPage}
          pendingLabel="Loading…"
          onClick={() => void query.fetchNextPage()}
        >
          Show more
        </Button>
      ) : null}
    </section>
  );
}
