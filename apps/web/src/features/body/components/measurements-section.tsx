"use client";

import { QuickLogForm } from "@/features/metrics/components/quick-log-form";
import { TrendChartView } from "@/features/metrics/components/trend-chart";
import { MetricValue } from "@/features/metrics/components/metric-value";
import type { MetricLog } from "@/features/metrics/log-cadence";
import { MEASUREMENT_PRESETS } from "@/features/metrics/metric-presets";
import { formatChange } from "@/features/metrics/metric-values";
import { firstDayOfRange, LONGEST_TREND_RANGE } from "@/features/metrics/trend-chart";
import { type CalendarDate, formatDayMonth } from "@/lib/calendar-date";
import { CARD_LIFT_CLASSES, CARD_TILT_DEGREES, tiltTowardsPointer } from "@/lib/tilt";
import { type BodyLogs, findLog } from "../api/use-body-metrics";
import { TrackMetricButton } from "./track-metric-button";

function MeasurementCard({ log, today }: Readonly<{ log: MetricLog; today: CalendarDate }>) {
  const { metric, entries } = log;
  const headingId = `measurement-${metric.id}`;
  const first = entries[0];
  const latest = entries.at(-1);
  return (
    <article
      aria-labelledby={headingId}
      {...tiltTowardsPointer(CARD_TILT_DEGREES)}
      className={`tilt-3d flex h-full flex-col gap-3 rounded-3xl bg-surface p-5 shadow-sm ${CARD_LIFT_CLASSES}`}
    >
      <div>
        <h3 id={headingId} className="font-display text-lg font-bold">
          {metric.name}
        </h3>
        {latest && first ? (
          <p className="flex flex-wrap items-baseline gap-x-2">
            <MetricValue
              value={latest.value}
              unit={metric.unit}
              className="font-display text-2xl font-bold"
            />
            <span className="text-sm text-ink/75">
              {first === latest
                ? `on ${formatDayMonth(latest.date, today.slice(0, 4))}`
                : `${formatChange(latest.value - first.value)} since ${formatDayMonth(first.date, today.slice(0, 4))}`}
            </span>
          </p>
        ) : (
          <p className="text-sm text-ink/75">Nothing logged in the last 90 days</p>
        )}
      </div>
      {entries.length > 1 ? (
        <TrendChartView
          tone="surface"
          metric={metric}
          entries={entries}
          firstDay={firstDayOfRange(today, LONGEST_TREND_RANGE)}
          lastDay={today}
        />
      ) : null}
      <div className="mt-auto">
        <QuickLogForm metric={metric} today={today} />
      </div>
    </article>
  );
}

/** Waist, chest and so on. Only the ones being tracked take up space; the rest are one tap away. */
export function MeasurementsSection({
  logs,
  today,
}: Readonly<{ logs: BodyLogs; today: CalendarDate }>) {
  const tracked = MEASUREMENT_PRESETS.flatMap(({ name }) => findLog(logs, name) ?? []);
  const untracked = MEASUREMENT_PRESETS.filter(({ name }) => !findLog(logs, name));
  return (
    <section aria-labelledby="measurements-heading" className="flex flex-col gap-4">
      <div>
        <h2 id="measurements-heading" className="font-display text-xl font-bold">
          Measurements
        </h2>
        <p className="text-sm text-ink/75">
          About once a month is enough. They show changes that the scale misses.
        </p>
      </div>
      {tracked.length > 0 ? (
        <ul aria-label="Measurements" className="grid gap-4 sm:grid-cols-2">
          {tracked.map((log) => (
            <li key={log.metric.id}>
              <MeasurementCard log={log} today={today} />
            </li>
          ))}
        </ul>
      ) : null}
      {untracked.length > 0 ? (
        <ul aria-label="Add a measurement" className="flex flex-wrap gap-2">
          {untracked.map((preset) => (
            <li key={preset.name}>
              <TrackMetricButton preset={preset} variant="secondary">
                {`Add ${preset.name.toLowerCase()}`}
              </TrackMetricButton>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
