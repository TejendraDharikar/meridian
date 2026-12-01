"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { NewEntryCard } from "@/components/ui/new-entry-card";
import { TEXT_BUTTON_CLASSES } from "@/components/ui/row-actions";
import { ListSkeleton } from "@/components/ui/skeleton";
import { useCategories } from "@/features/categories/api/use-categories";
import type { CalendarDate } from "@/lib/calendar-date";
import { useApplyRoutinesOnOpen, useRoutines } from "../api/use-routines";
import type { Routine } from "../types";
import { RoutineForm } from "./routine-form";
import { RoutineItem } from "./routine-item";

interface DayProps {
  /** The day on screen; changes to routines apply to it straight away. */
  date: CalendarDate;
  today: CalendarDate;
}

function countLabel(count: number): string {
  return count === 1 ? "1 routine" : `${String(count)} routines`;
}

/** The routines folded into one line until shown, since they are set up once and rarely edited. */
function CollapsibleRoutines({ routines, date, today }: DayProps & { routines: Routine[] }) {
  const [isOpen, setIsOpen] = useState(false);
  const listId = useId();
  const categories = useCategories("ACTIVITY");
  const categoriesById = new Map(
    (categories.data?.items ?? []).map((category) => [category.id, category]),
  );
  const pausedCount = routines.filter((routine) => routine.isPaused).length;
  return (
    <div className="overflow-hidden rounded-2xl bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3 py-1 pr-1 pl-4">
        <p className="py-2 text-sm">
          <span className="font-semibold">{countLabel(routines.length)}</span>
          {pausedCount > 0 ? ` · ${String(pausedCount)} paused` : ""}
        </p>
        <button
          type="button"
          className={TEXT_BUTTON_CLASSES}
          aria-expanded={isOpen}
          aria-controls={listId}
          onClick={() => {
            setIsOpen((open) => !open);
          }}
        >
          {isOpen ? "Hide" : "Show"}
        </button>
      </div>
      <ul id={listId} hidden={!isOpen} className="divide-y divide-ink/10 border-t border-ink/10">
        {routines.map((routine) => (
          <RoutineItem
            key={routine.id}
            routine={routine}
            category={routine.categoryId ? categoriesById.get(routine.categoryId) : undefined}
            date={date}
            today={today}
          />
        ))}
      </ul>
    </div>
  );
}

/**
 * Activities that come back on chosen days, such as a morning run. They are added to today and to
 * later days when opened, so the day is planned without typing them again.
 */
export function Routines({ date, today }: DayProps) {
  const routines = useRoutines();
  useApplyRoutinesOnOpen(date, today);
  const [isAdding, setIsAdding] = useState(false);
  const closeAdding = () => {
    setIsAdding(false);
  };

  return (
    <section aria-labelledby="routines-heading" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <h2 id="routines-heading" className="font-display text-xl font-bold">
          Routines
        </h2>
        {isAdding ? null : (
          <Button
            variant="secondary"
            className="px-4 text-sm"
            aria-label="Add a routine"
            onClick={() => {
              setIsAdding(true);
            }}
          >
            Add
          </Button>
        )}
      </div>
      {isAdding ? (
        <NewEntryCard title="Add a routine">
          <RoutineForm date={date} today={today} onClose={closeAdding} />
        </NewEntryCard>
      ) : null}
      {routines.isPending ? <ListSkeleton label="Loading routines…" rows={1} /> : null}
      {routines.isError ? (
        <LoadError onRetry={() => void routines.refetch()}>
          We could not load your routines.
        </LoadError>
      ) : null}
      {routines.data?.items.length === 0 ? (
        <p className="rounded-2xl bg-surface p-6 text-center shadow-sm">
          No routines yet. Add the things you do most days once, and they appear each day.
        </p>
      ) : null}
      {routines.data && routines.data.items.length > 0 ? (
        <CollapsibleRoutines routines={routines.data.items} date={date} today={today} />
      ) : null}
    </section>
  );
}
