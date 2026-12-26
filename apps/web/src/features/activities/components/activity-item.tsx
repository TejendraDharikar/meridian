"use client";

import { useId, useOptimistic, useState, useTransition } from "react";
import { RowActions, TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { WaitingLabel } from "@/components/ui/waiting-label";
import type { Category } from "@/features/categories/types";
import { addDays, type CalendarDate } from "@/lib/calendar-date";
import { formatMinutes } from "@/lib/duration";
import { tiltTowardsPointer } from "@/lib/tilt";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteActivity, useUpdateActivity } from "../api/use-activity-mutations";
import type { Activity } from "../types";
import { ActivityForm } from "./activity-form";

interface ActivityItemProps {
  activity: Activity;
  category: Category | undefined;
  /** Today in the user's time zone, which decides where "Move" sends an unfinished activity. */
  today: CalendarDate;
  /** True while a save of this activity waits to reach the server (ADR 0025). */
  isWaiting: boolean;
  /** Resolves once the tick is saved, refused or queued. */
  onTick: (activity: Activity, isDone: boolean) => Promise<void>;
}

/**
 * Category, minutes and a Routine tag, each only when it applies: a quick-added activity has none
 * of them yet.
 */
function ActivityDetails({ activity, category }: Pick<ActivityItemProps, "activity" | "category">) {
  const hasMinutes = activity.minutes > 0;
  const isFromRoutine = activity.routineId !== null;
  if (!category && !hasMinutes && !isFromRoutine) return null;
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-ink/75">
      {category ? (
        <>
          <span
            aria-hidden="true"
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: category.color }}
          />
          <span>{category.name}</span>
        </>
      ) : null}
      {category && hasMinutes ? <span aria-hidden="true">·</span> : null}
      {hasMinutes ? <span>{formatMinutes(activity.minutes)}</span> : null}
      {isFromRoutine ? (
        <span className="rounded-full bg-ink/8 px-2 py-0.5 text-xs font-semibold text-ink/80">
          Routine
        </span>
      ) : null}
    </p>
  );
}

function ConfirmActivityDelete({
  activity,
  onCancel,
}: {
  activity: Activity;
  onCancel: () => void;
}) {
  const deleteActivity = useDeleteActivity();
  return (
    <DeleteConfirmation
      label={`Delete ${activity.title}?`}
      isPending={deleteActivity.isPending}
      errorMessage={
        deleteActivity.isError
          ? getProblemMessage(deleteActivity.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deleteActivity.save({ params: { path: { activityId: activity.id } } });
      }}
      onCancel={onCancel}
    >
      Delete “{activity.title}”?
    </DeleteConfirmation>
  );
}

/**
 * Moves an unfinished activity on: from a past day to today, otherwise to the next day. Done
 * activities stay where they happened.
 */
function MoveButton({ activity, today }: Readonly<{ activity: Activity; today: CalendarDate }>) {
  const updateActivity = useUpdateActivity();
  if (activity.isDone) return null;
  const target = activity.date < today ? today : addDays(activity.date, 1);
  const label = activity.date < today ? "Move to today" : "Move to tomorrow";
  return (
    <button
      type="button"
      className={TEXT_BUTTON_CLASSES}
      aria-label={`${label}: ${activity.title}`}
      disabled={updateActivity.isPending}
      onClick={() => {
        updateActivity.save({
          params: { path: { activityId: activity.id } },
          body: { date: target },
        });
      }}
    >
      {label}
    </button>
  );
}

/** The check that draws itself inside the box. The checkbox before it carries the meaning. */
function TickMark() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="pointer-events-none absolute size-5 stroke-on-accent opacity-0 transition-[stroke-dashoffset,opacity] delay-75 duration-300 ease-out [stroke-dasharray:1] [stroke-dashoffset:1] peer-checked:opacity-100 peer-checked:[stroke-dashoffset:0] forced-colors:hidden"
    >
      <path pathLength={1} d="m5 12.5 4.5 4.5L19 7.5" />
    </svg>
  );
}

/** Slight, because the row is wide and has buttons to aim at. */
const MAX_TILT_DEGREES = 3;

type RowMode = "view" | "edit" | "confirmDelete";

/** One activity: tick it done, edit it in place, or delete it after a confirmation. */
export function ActivityItem({ activity, category, today, isWaiting, onTick }: ActivityItemProps) {
  const [mode, setMode] = useState<RowMode>("view");
  const checkboxId = useId();
  // The cache update lands a tick after the click, so without this the box flickers back.
  const [isChecked, setOptimisticChecked] = useOptimistic(activity.isDone);
  const [, startTransition] = useTransition();
  const tick = (isDone: boolean) => {
    startTransition(async () => {
      setOptimisticChecked(isDone);
      await onTick(activity, isDone);
    });
  };
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") {
    return (
      <li className="rounded-2xl bg-surface p-4 shadow-sm motion-safe:animate-row-in">
        <ActivityForm date={activity.date} activity={activity} onClose={showView} />
      </li>
    );
  }
  if (mode === "confirmDelete") {
    return (
      <li className="rounded-2xl bg-surface p-4 shadow-sm motion-safe:animate-row-in">
        <ConfirmActivityDelete activity={activity} onCancel={showView} />
      </li>
    );
  }

  return (
    <li
      {...tiltTowardsPointer(MAX_TILT_DEGREES)}
      className="tilt-3d rounded-2xl bg-surface p-3 shadow-sm hover:shadow-lg motion-safe:animate-row-in motion-safe:hover:-translate-y-0.5"
    >
      <div className="flex min-w-0 items-start gap-3">
        <span className="relative flex size-11 shrink-0 items-center justify-center">
          <input
            id={checkboxId}
            type="checkbox"
            checked={isChecked}
            onChange={(event) => {
              tick(event.target.checked);
            }}
            className="peer size-7 cursor-pointer appearance-none rounded-full border-2 border-ink/50 transition-colors duration-200 checked:border-accent checked:bg-accent hover:border-accent motion-safe:checked:animate-tick focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent forced-colors:appearance-auto"
          />
          <TickMark />
        </span>
        <div className="min-w-0 flex-1 pt-2.5">
          <label
            htmlFor={checkboxId}
            className={`block cursor-pointer font-semibold break-words transition-colors duration-300 ${isChecked ? "text-ink/75 line-through" : ""}`}
          >
            {activity.title}
          </label>
          {isWaiting ? <WaitingLabel /> : null}
          <ActivityDetails activity={activity} category={category} />
          <div className="-ml-3 flex flex-wrap">
            <RowActions
              editLabel={`Edit ${activity.title}`}
              deleteLabel={`Delete ${activity.title}`}
              onEdit={() => {
                setMode("edit");
              }}
              onDelete={() => {
                setMode("confirmDelete");
              }}
            />
            <MoveButton activity={activity} today={today} />
          </div>
        </div>
      </div>
    </li>
  );
}
