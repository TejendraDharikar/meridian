"use client";

import type { CalendarDate } from "@/lib/calendar-date";
import { describeChange, getLatestEntries } from "../metric-values";
import { MetricValue } from "./metric-value";
import { entriesInRange, firstDayOfRange, TREND_RANGES, type TrendRange } from "../trend-chart";
import type { Metric, MetricEntry } from "../types";
import { TrendChartView } from "./trend-chart";

interface SelectedTrend {
  metric: Metric;
  entries: readonly MetricEntry[];
}

interface MetricsHeroProps {
  today: CalendarDate;
  metricCount: number;
  loggedTodayCount: number;
  selected: SelectedTrend | undefined;
  range: TrendRange;
  onRangeChange: (range: TrendRange) => void;
}

function RangePicker({
  value,
  onChange,
}: Readonly<{ value: TrendRange; onChange: (range: TrendRange) => void }>) {
  return (
    <div role="group" aria-label="Chart range" className="flex gap-1 rounded-full bg-white/10 p-1">
      {TREND_RANGES.map((range) => (
        <button
          key={range}
          type="button"
          aria-pressed={range === value}
          onClick={() => {
            onChange(range);
          }}
          className={`min-h-11 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-accent-soft ${
            range === value ? "bg-white text-hero" : "text-white hover:bg-white/10"
          }`}
        >
          {range} days
        </button>
      ))}
    </div>
  );
}

function summaryFor(metricCount: number, loggedTodayCount: number): string {
  if (metricCount === 0) return "Track sleep, weight, water or anything you can count";
  return `${String(loggedTodayCount)} of ${String(metricCount)} logged today`;
}

/** The headline number for the selected metric, and how it moved since the entry before. */
function LatestValue({
  metric,
  entries,
  today,
}: SelectedTrend & Readonly<{ today: CalendarDate }>) {
  const { latest, previous } = getLatestEntries(entries);
  if (!latest) return <p className="text-white/85">Nothing logged in the last 90 days.</p>;
  return (
    <p className="flex flex-wrap items-baseline gap-x-3">
      <MetricValue
        value={latest.value}
        unit={metric.unit}
        className="font-display text-4xl font-bold"
      />
      {previous ? (
        <span className="text-sm text-white/85">{describeChange(latest, previous, today)}</span>
      ) : null}
    </p>
  );
}

/** The dark card at the top of Metrics: today's progress and the selected metric's trend. */
export function MetricsHero(props: MetricsHeroProps) {
  const { today, metricCount, loggedTodayCount, selected, range, onRangeChange } = props;
  const firstDay = firstDayOfRange(today, range);

  return (
    <section
      aria-label="Metrics overview"
      className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-lg dark:ring-1 dark:ring-white/10"
    >
      {/* Soft glow, purely decorative. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-16 size-64 rounded-full bg-accent/30 blur-3xl dark:opacity-50"
      />
      <div className="relative flex flex-col gap-5">
        <div>
          <h1 className="font-display text-3xl font-bold">Metrics</h1>
          <p className="text-sm text-white/85">{summaryFor(metricCount, loggedTodayCount)}</p>
        </div>
        {selected ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold tracking-wide text-white/85 uppercase">
                  {selected.metric.name}
                </h2>
                <LatestValue {...selected} today={today} />
              </div>
              <RangePicker value={range} onChange={onRangeChange} />
            </div>
            {/* Keyed by metric and range so the line draws in again on every switch. */}
            <TrendChartView
              key={`${selected.metric.id}-${String(range)}`}
              metric={selected.metric}
              entries={entriesInRange(selected.entries, firstDay, today)}
              firstDay={firstDay}
              lastDay={today}
            />
          </>
        ) : null}
      </div>
    </section>
  );
}
