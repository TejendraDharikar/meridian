"use client";

import { LinesSkeleton } from "@/components/ui/skeleton";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { DeleteConfirmation } from "@/components/ui/delete-confirmation";
import type { CalendarDate } from "@/lib/calendar-date";
import { getProblemMessage } from "@/lib/problem";
import { useDeleteMetric } from "../api/use-metric-mutations";
import type { Metric, MetricEntry } from "../types";
import { EntryForm } from "./entry-form";
import { EntryRow } from "./entry-row";
import { MetricForm } from "./metric-form";

type HeaderMode = "view" | "edit" | "delete";

interface MetricHistoryProps {
  metric: Metric;
  entries: readonly MetricEntry[] | undefined;
  /** The screen shows the retry; this only stops the list from looking like it is still loading. */
  hasLoadError: boolean;
  today: CalendarDate;
}

function MetricActions({ metric }: Readonly<{ metric: Metric }>) {
  const [mode, setMode] = useState<HeaderMode>("view");
  const deleteMetric = useDeleteMetric();
  const showView = () => {
    setMode("view");
  };

  if (mode === "edit") return <MetricForm metric={metric} onSaved={showView} onCancel={showView} />;
  if (mode === "delete") {
    return (
      <DeleteConfirmation
        label={`Delete ${metric.name}?`}
        isPending={deleteMetric.isPending}
        errorMessage={
          deleteMetric.isError
            ? getProblemMessage(deleteMetric.error, "Could not delete. Please try again.")
            : undefined
        }
        onConfirm={() => {
          deleteMetric.mutate({ params: { path: { metricId: metric.id } } });
        }}
        onCancel={showView}
      >
        Delete {metric.name} and every value logged for it?
      </DeleteConfirmation>
    );
  }
  return (
    <div className="flex gap-2">
      <Button
        variant="secondary"
        className="px-4 text-sm"
        onClick={() => {
          setMode("edit");
        }}
      >
        Edit metric
      </Button>
      <Button
        variant="secondary"
        className="px-4 text-sm"
        onClick={() => {
          setMode("delete");
        }}
      >
        Delete metric
      </Button>
    </div>
  );
}

/** "Add a past day" opens the form for backfilling; today's value is logged from the card. */
function PastDayLogger({ metric, today }: Readonly<{ metric: Metric; today: CalendarDate }>) {
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen) {
    return (
      <EntryForm
        metric={metric}
        today={today}
        onClose={() => {
          setIsOpen(false);
        }}
      />
    );
  }
  return (
    <Button
      variant="secondary"
      className="self-start px-4 text-sm"
      onClick={() => {
        setIsOpen(true);
      }}
    >
      Add a past day
    </Button>
  );
}

// A week fits on a phone screen; the rest of the 90 days is one tap away.
const VISIBLE_BY_DEFAULT = 7;

interface EntryListProps {
  metric: Metric;
  newestFirst: readonly MetricEntry[];
  today: CalendarDate;
}

/** The newest week of values, with a button to show the rest. */
function EntryList({ metric, newestFirst, today }: EntryListProps) {
  const [showAll, setShowAll] = useState(false);
  const hiddenCount = newestFirst.length - VISIBLE_BY_DEFAULT;
  const visible = showAll ? newestFirst : newestFirst.slice(0, VISIBLE_BY_DEFAULT);

  return (
    <div className="flex flex-col gap-2">
      <ul aria-label={`${metric.name} values`} className="divide-y divide-ink/10">
        {visible.map((entry) => (
          <EntryRow key={entry.date} metric={metric} entry={entry} today={today} />
        ))}
      </ul>
      {hiddenCount > 0 ? (
        <Button
          variant="secondary"
          className="self-center px-4 text-sm"
          aria-expanded={showAll}
          onClick={() => {
            setShowAll((shown) => !shown);
          }}
        >
          {showAll ? "Show fewer" : `Show all ${String(newestFirst.length)} values`}
        </Button>
      ) : null}
    </div>
  );
}

/** The selected metric: rename or delete it, log any past day, and edit recent values. */
export function MetricHistory({ metric, entries, hasLoadError, today }: MetricHistoryProps) {
  const newestFirst = [...(entries ?? [])].reverse();

  return (
    <section
      aria-labelledby="metric-history-heading"
      className="flex flex-col gap-5 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <div className="flex flex-col gap-3">
        <h2 id="metric-history-heading" className="font-display text-xl font-bold break-words">
          {metric.name} history
        </h2>
        <MetricActions key={metric.id} metric={metric} />
      </div>
      {/* Keys reset each part when the metric changes. Siblings need different keys, or React
          mixes them up and keeps one metric's open form under another. */}
      <PastDayLogger key={`${metric.id}-past-day`} metric={metric} today={today} />
      {entries === undefined ? (
        hasLoadError ? (
          <p className="text-ink/75">Values could not load.</p>
        ) : (
          <LinesSkeleton label="Loading values…" />
        )
      ) : newestFirst.length === 0 ? (
        <p className="text-ink/75">No values in the last 90 days.</p>
      ) : (
        <EntryList
          key={`${metric.id}-entries`}
          metric={metric}
          newestFirst={newestFirst}
          today={today}
        />
      )}
    </section>
  );
}
