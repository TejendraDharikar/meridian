"use client";

import { type CSSProperties, useState } from "react";
import { RowActions } from "@/components/ui/row-actions";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import { type CalendarDate, formatDayMonth } from "@/lib/calendar-date";
import { getProblemMessage } from "@/lib/problem";
import { useDeletePlan } from "../api/use-plan-mutations";
import { STATUS_LABELS } from "../plan-status";
import { describeTiming } from "../plan-timing";
import { STATUS_STYLES } from "../status-styles";
import {
  barGeometry,
  elapsedFraction,
  type MonthTick,
  percentOf,
  type TimelineWindow,
} from "../timeline";
import type { Plan } from "../types";
import { PlanForm } from "./plan-form";

/** Delay between rows' entrance and bar animations, for a gentle cascade. */
const STAGGER_MS = 70;
const PERCENT = 100;

interface PlanRowProps {
  plan: Plan;
  index: number;
  today: CalendarDate;
  window: TimelineWindow;
  ticks: MonthTick[];
  onSetCompleted: (plan: Plan, isCompleted: boolean) => void;
}

function CheckIcon({ className = "" }: Readonly<{ className?: string }>) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className}>
      <path
        d="M5 10.5l3.2 3.2L15 7"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CompleteToggle({ plan, onToggle }: Readonly<{ plan: Plan; onToggle: () => void }>) {
  const isDone = plan.status === "DONE";
  return (
    <button
      type="button"
      aria-pressed={isDone}
      aria-label={isDone ? `Reopen ${plan.title}` : `Mark ${plan.title} done`}
      onClick={onToggle}
      className="group flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <span
        className={`flex size-7 items-center justify-center rounded-full transition-all duration-300 ${
          isDone
            ? "bg-accent text-on-accent shadow-md shadow-accent/30"
            : "text-transparent ring-2 ring-ink/25 group-hover:text-accent/60 group-hover:ring-accent"
        }`}
      >
        <CheckIcon className={`size-4 ${isDone ? "motion-safe:animate-pop-in" : ""}`} />
      </span>
    </button>
  );
}

function TimelineTrack({
  plan,
  index,
  today,
  window,
  ticks,
}: Omit<PlanRowProps, "onSetCompleted">) {
  const { left, width } = barGeometry(plan, window);
  const style = STATUS_STYLES[plan.status];
  const filled = plan.status === "IN_PROGRESS" ? elapsedFraction(plan, today) * PERCENT : PERCENT;
  const barStyle: CSSProperties = {
    left: `${String(left)}%`,
    width: `${String(width)}%`,
    animationDelay: `${String(index * STAGGER_MS + 150)}ms`,
  };

  return (
    <div aria-hidden="true" className="relative mt-3 h-3.5">
      {ticks.map((tick) => (
        <span
          key={tick.date}
          className="absolute inset-y-0 w-px bg-ink/10"
          style={{ left: `${String(tick.percent)}%` }}
        />
      ))}
      <div
        className={`absolute inset-y-0 min-w-2 origin-left overflow-hidden rounded-full motion-safe:animate-bar-grow ${style.track}`}
        style={barStyle}
      >
        <div
          className={`h-full rounded-full ${style.bar}`}
          style={{ width: `${String(filled)}%` }}
        />
      </div>
      <span
        className="absolute -inset-y-1.5 w-0.5 -translate-x-1/2 rounded-full bg-highlight"
        style={{ left: `${String(percentOf(today, window))}%` }}
      />
    </div>
  );
}

function ConfirmPlanDelete({ plan, onCancel }: { plan: Plan; onCancel: () => void }) {
  const deletePlan = useDeletePlan();
  return (
    <DeleteConfirmation
      label={`Delete ${plan.title}?`}
      isPending={deletePlan.isPending}
      errorMessage={
        deletePlan.isError
          ? getProblemMessage(deletePlan.error, "Could not delete. Please try again.")
          : undefined
      }
      onConfirm={() => {
        deletePlan.mutate({ params: { path: { planId: plan.id } } });
      }}
      onCancel={onCancel}
    >
      Delete “{plan.title}”?
    </DeleteConfirmation>
  );
}

type RowMode = "view" | "edit" | "confirmDelete";

/**
 * One plan: its details as text (what screen readers hear) and its bar on the shared timeline
 * (decorative). Rows rise in one after another and their bars grow from the start date.
 */
export function PlanRow(props: PlanRowProps) {
  const { plan, index, today, onSetCompleted } = props;
  const [mode, setMode] = useState<RowMode>("view");
  const currentYear = today.slice(0, 4);
  const isDone = plan.status === "DONE";
  const showView = () => {
    setMode("view");
  };

  return (
    <li
      className="rounded-2xl p-3 transition-colors hover:bg-background/70 motion-safe:animate-rise-in"
      style={{ animationDelay: `${String(index * STAGGER_MS)}ms` }}
    >
      {mode === "edit" ? (
        <PlanForm today={today} plan={plan} onClose={showView} />
      ) : mode === "confirmDelete" ? (
        <ConfirmPlanDelete plan={plan} onCancel={showView} />
      ) : (
        <div className="flex items-start gap-3">
          <CompleteToggle
            plan={plan}
            onToggle={() => {
              onSetCompleted(plan, !isDone);
            }}
          />
          <div className="min-w-0 flex-1 pt-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h3
                className={`font-semibold break-words ${isDone ? "text-ink/75 line-through" : ""}`}
              >
                {plan.title}
              </h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[plan.status].badge}`}
              >
                {STATUS_LABELS[plan.status]}
              </span>
            </div>
            <p className="text-sm text-ink/75">
              {formatDayMonth(plan.startDate, currentYear)} –{" "}
              {formatDayMonth(plan.endDate, currentYear)} · {describeTiming(plan, today)}
            </p>
            {plan.description ? (
              <p className="mt-1 line-clamp-2 text-sm break-words">{plan.description}</p>
            ) : null}
            <RowActions
              className="-ml-3"
              editLabel={`Edit ${plan.title}`}
              deleteLabel={`Delete ${plan.title}`}
              onEdit={() => {
                setMode("edit");
              }}
              onDelete={() => {
                setMode("confirmDelete");
              }}
            />
          </div>
        </div>
      )}
      {mode === "view" ? <TimelineTrack {...props} /> : null}
    </li>
  );
}
