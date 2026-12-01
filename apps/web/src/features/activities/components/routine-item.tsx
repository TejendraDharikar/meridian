"use client";

import { useState } from "react";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import type { Category } from "@/features/categories/types";
import type { CalendarDate } from "@/lib/calendar-date";
import { formatMinutes } from "@/lib/duration";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteRoutine, usePauseRoutine, useResumeRoutine } from "../api/use-routines";
import { describeWeekdays } from "../routine-labels";
import type { Routine } from "../types";
import { RoutineForm } from "./routine-form";

interface RoutineItemProps {
  routine: Routine;
  category: Category | undefined;
  date: CalendarDate;
  today: CalendarDate;
}

function ConfirmRoutineDelete({
  routine,
  date,
  today,
  onCancel,
}: Readonly<{ routine: Routine; date: CalendarDate; today: CalendarDate; onCancel: () => void }>) {
  const deleteRoutine = useDeleteRoutine(date, today);
  return (
    <DeleteConfirmation
      label={`Delete the ${routine.title} routine?`}
      isPending={deleteRoutine.isPending}
      errorMessage={
        deleteRoutine.isError
          ? getProblemMessage(deleteRoutine.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deleteRoutine.mutate({ params: { path: { routineId: routine.id } } });
      }}
      onCancel={onCancel}
    >
      Delete the {routine.title} routine? Activities it already added stay.
    </DeleteConfirmation>
  );
}

type RowMode = "view" | "edit" | "confirmDelete";

/** One routine: its days, minutes and category, with Edit, Pause or Resume, and Delete. */
export function RoutineItem({ routine, category, date, today }: RoutineItemProps) {
  const [mode, setMode] = useState<RowMode>("view");
  const pause = usePauseRoutine(date, today);
  const resume = useResumeRoutine(date, today);
  const toggle = routine.isPaused ? resume : pause;
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <RoutineForm date={date} today={today} routine={routine} onClose={showView} />
      </li>
    );
  }
  if (mode === "confirmDelete") {
    return (
      <li className="p-4 motion-safe:animate-row-in">
        <ConfirmRoutineDelete routine={routine} date={date} today={today} onCancel={showView} />
      </li>
    );
  }
  const details = [
    category?.name,
    routine.minutes > 0 ? formatMinutes(routine.minutes) : undefined,
  ].filter((part) => part !== undefined);
  return (
    <li className="px-4 pt-3 pb-1 motion-safe:animate-row-in">
      <div className={`flex flex-col gap-0.5 ${routine.isPaused ? "text-ink/75" : ""}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-semibold break-words">{routine.title}</span>
          <span className="text-sm font-semibold">
            {routine.isPaused ? "Paused" : describeWeekdays(routine.weekdays)}
          </span>
        </div>
        {details.length > 0 ? <p className="text-sm text-ink/75">{details.join(" · ")}</p> : null}
        <div className="-ml-3 flex flex-wrap">
          <button
            type="button"
            className={TEXT_BUTTON_CLASSES}
            aria-label={`Edit ${routine.title}`}
            onClick={() => {
              setMode("edit");
            }}
          >
            Edit
          </button>
          <button
            type="button"
            className={TEXT_BUTTON_CLASSES}
            aria-label={`${routine.isPaused ? "Resume" : "Pause"} ${routine.title}`}
            disabled={toggle.isPending}
            onClick={() => {
              toggle.mutate({ params: { path: { routineId: routine.id } } });
            }}
          >
            {routine.isPaused ? "Resume" : "Pause"}
          </button>
          <button
            type="button"
            className={TEXT_BUTTON_CLASSES}
            aria-label={`Delete ${routine.title}`}
            onClick={() => {
              setMode("confirmDelete");
            }}
          >
            Delete
          </button>
        </div>
      </div>
    </li>
  );
}
