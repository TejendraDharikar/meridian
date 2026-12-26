"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Celebration } from "@/components/ui/celebration";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { type CalendarDate, formatShortDate } from "@/lib/calendar-date";
import { CARD_LIFT_CLASSES, CARD_TILT_DEGREES, tiltTowardsPointer } from "@/lib/tilt";
import { currentStreak, describeGoal, describeStreak, hasGoal, meetsGoal } from "../goals";
import { isLoggedDaily } from "../log-cadence";
import { describeChange, getLatestEntries } from "../metric-values";
import { MetricValue } from "./metric-value";
import { QuickLogForm } from "./quick-log-form";
import type { Metric, MetricEntry } from "../types";

interface MetricCardProps {
  metric: Metric;
  /** Undefined while the entries are loading or when they failed to load. */
  entries: readonly MetricEntry[] | undefined;
  hasLoadError: boolean;
  today: CalendarDate;
  isSelected: boolean;
  onSelect: () => void;
}

function LatestSummary({
  metric,
  entries,
  today,
}: Readonly<{ metric: Metric; entries: readonly MetricEntry[]; today: CalendarDate }>) {
  const { latest, previous } = getLatestEntries(entries);
  if (!latest) return <p className="text-ink/75">Nothing logged yet</p>;
  const when = latest.date === today ? "Today" : formatShortDate(latest.date);
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <MetricValue
        value={latest.value}
        unit={metric.unit}
        className="font-display text-2xl font-bold"
      />
      <span className="text-sm text-ink/75">
        {when}
        {previous ? ` · ${describeChange(latest, previous, today)}` : ""}
      </span>
    </p>
  );
}

/**
 * "Goal 4–5 L · 5-day streak", either part alone, or nothing when there is neither. The goal
 * shows while the values load; the streak needs them.
 */
function GoalSummary({
  metric,
  entries,
  today,
}: Readonly<{ metric: Metric; entries: readonly MetricEntry[] | undefined; today: CalendarDate }>) {
  // Days in a row only mean something for a metric that is logged every day.
  const streak =
    entries && isLoggedDaily(metric) ? describeStreak(currentStreak(entries, today, metric)) : null;
  const parts = [describeGoal(metric, metric.unit), streak].filter((part) => part !== null);
  if (parts.length === 0) return null;
  return <p className="text-sm font-medium text-ink/75">{parts.join(" · ")}</p>;
}

/** One metric: its latest value, the change since the entry before, and a quick log field. */
export function MetricCard(props: MetricCardProps) {
  const { metric, entries, hasLoadError, today, isSelected, onSelect } = props;
  // Goes up each time a logged value reaches the goal, which replays the confetti.
  const [goalsReached, setGoalsReached] = useState(0);
  return (
    <article
      aria-labelledby={`metric-${metric.id}`}
      {...tiltTowardsPointer(CARD_TILT_DEGREES)}
      className={`tilt-3d relative flex flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-row-in ${CARD_LIFT_CLASSES} ${
        isSelected ? "ring-2 ring-accent" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 id={`metric-${metric.id}`} className="font-display text-lg font-bold break-words">
            {metric.name}
          </h3>
          {entries ? (
            <LatestSummary metric={metric} entries={entries} today={today} />
          ) : hasLoadError ? (
            <p className="text-ink/75">Values could not load</p>
          ) : (
            <LinesSkeleton label={`Loading ${metric.name}…`} lines={2} />
          )}
          <GoalSummary metric={metric} entries={entries} today={today} />
        </div>
        <Button
          variant="secondary"
          className="shrink-0 px-4 text-sm"
          aria-pressed={isSelected}
          aria-label={`Show ${metric.name} trend`}
          onClick={onSelect}
        >
          Trend
        </Button>
      </div>
      <QuickLogForm
        metric={metric}
        today={today}
        onSaved={(value) => {
          const isReached = hasGoal(metric) && meetsGoal(value, metric);
          setGoalsReached(isReached ? goalsReached + 1 : 0);
        }}
      />
      {goalsReached > 0 ? (
        <>
          <p role="status" className="text-sm font-semibold text-accent-strong">
            Goal reached today
          </p>
          <Celebration key={goalsReached} />
        </>
      ) : null}
    </article>
  );
}
