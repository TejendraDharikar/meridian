"use client";

import { ListSkeleton } from "@/components/ui/skeleton";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { LoadError } from "@/components/ui/load-error";
import { useCurrentUser } from "@/features/auth/api/use-current-user";
import { type CalendarDate, todayInTimeZone } from "@/lib/calendar-date";
import { useMetrics, useRecentEntries } from "../api/use-metrics";
import { DEFAULT_TREND_RANGE, type TrendRange } from "../trend-chart";
import type { Metric, MetricEntry } from "../types";
import { MetricCard } from "./metric-card";
import { MetricForm } from "./metric-form";
import { MetricLibrary } from "./metric-library";
import { MetricHistory } from "./metric-history";
import { MetricsHero } from "./metrics-hero";

function countLoggedOn(day: CalendarDate, entryLists: readonly (MetricEntry[] | undefined)[]) {
  return entryLists.filter((entries) => entries?.some((entry) => entry.date === day)).length;
}

function NewMetricCard({
  onSaved,
  onCancel,
}: Readonly<{
  onSaved: (metric: Metric) => void;
  onCancel: () => void;
}>) {
  return (
    <section
      aria-labelledby="new-metric-heading"
      className="rounded-3xl bg-surface p-5 shadow-sm motion-safe:animate-rise-in"
    >
      <h2 id="new-metric-heading" className="mb-4 font-display text-xl font-bold">
        New metric
      </h2>
      <MetricForm onSaved={onSaved} onCancel={onCancel} />
    </section>
  );
}

/**
 * Metrics: today's logging progress and a trend chart for the selected metric, a card per metric
 * with a quick "log today" field, and the selected metric's history.
 */
export function MetricsScreen() {
  const currentUser = useCurrentUser();
  const today = todayInTimeZone(currentUser.data?.timeZone ?? "UTC");
  const metricsQuery = useMetrics();
  const metrics = useMemo(
    () => metricsQuery.data?.pages.flatMap((page) => page.items) ?? [],
    [metricsQuery.data],
  );
  const entryQueries = useRecentEntries(
    metrics.map((metric) => metric.id),
    today,
  );
  const [selectedId, setSelectedId] = useState<string>();
  const [range, setRange] = useState<TrendRange>(DEFAULT_TREND_RANGE);
  const [isAdding, setIsAdding] = useState(false);
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  // ProtectedShell renders this only after the user has loaded.
  if (!currentUser.data) return null;

  const entryLists = entryQueries.map((query) => query.data?.items);
  const entriesOf = (metricId: string) => entryLists[metrics.findIndex((m) => m.id === metricId)];
  // Falls back to the first metric, also after the selected one is deleted.
  const selected = metrics.find((metric) => metric.id === selectedId) ?? metrics[0];
  const selectedEntries = selected ? entriesOf(selected.id) : undefined;
  const failedEntryQueries = entryQueries.filter((query) => query.isError);
  const closeNewMetric = () => {
    setIsAdding(false);
  };

  return (
    <div data-area="metrics" className="flex flex-col gap-6">
      <MetricsHero
        today={today}
        metricCount={metrics.length}
        loggedTodayCount={countLoggedOn(today, entryLists)}
        selected={
          selected && selectedEntries ? { metric: selected, entries: selectedEntries } : undefined
        }
        range={range}
        onRangeChange={setRange}
      />
      {isAdding ? (
        <NewMetricCard
          onSaved={(metric) => {
            setSelectedId(metric.id);
            closeNewMetric();
          }}
          onCancel={closeNewMetric}
        />
      ) : null}
      <section aria-labelledby="metrics-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="metrics-heading" className="font-display text-xl font-bold">
            Your metrics
          </h2>
          <div className="flex flex-wrap gap-2">
            {/* Without any metrics the library is already open below. */}
            {metrics.length > 0 ? (
              <Button
                variant="secondary"
                aria-expanded={isLibraryOpen}
                onClick={() => {
                  setIsLibraryOpen(!isLibraryOpen);
                }}
              >
                Library
              </Button>
            ) : null}
            {isAdding ? null : (
              <Button
                onClick={() => {
                  setIsAdding(true);
                }}
              >
                New metric
              </Button>
            )}
          </div>
        </div>
        {failedEntryQueries.length > 0 ? (
          <LoadError
            onRetry={() => {
              for (const query of failedEntryQueries) void query.refetch();
            }}
          >
            Some values could not be loaded.
          </LoadError>
        ) : null}
        {metricsQuery.isPending ? (
          <ListSkeleton label="Loading metrics…" />
        ) : !metricsQuery.data ? (
          <LoadError onRetry={() => void metricsQuery.refetch()}>
            We could not load your metrics.
          </LoadError>
        ) : metrics.length === 0 ? (
          <p className="rounded-3xl bg-surface p-6 text-center shadow-sm">
            No metrics yet. Pick some below or make your own, and log a value each day to see its
            trend.
          </p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2" aria-label="Metrics">
            {metrics.map((metric, index) => (
              <li key={metric.id} className="flex flex-col">
                <MetricCard
                  metric={metric}
                  entries={entryLists[index]}
                  hasLoadError={entryQueries[index]?.isError ?? false}
                  today={today}
                  isSelected={metric.id === selected?.id}
                  onSelect={() => {
                    setSelectedId(metric.id);
                  }}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
      {metricsQuery.data && (isLibraryOpen || metrics.length === 0) ? (
        <MetricLibrary
          metrics={metrics}
          onAdded={(metric) => {
            setSelectedId(metric.id);
            // Stays open after the first one, so several can be added in a row.
            setIsLibraryOpen(true);
          }}
        />
      ) : null}
      {selected ? (
        <MetricHistory
          metric={selected}
          entries={selectedEntries}
          hasLoadError={entryQueries[metrics.indexOf(selected)]?.isError ?? false}
          today={today}
        />
      ) : null}
    </div>
  );
}
