"use client";

import { AreaHero } from "@/components/ui/area-hero";
import { MetricValue } from "@/features/metrics/components/metric-value";
import { QuickLogForm } from "@/features/metrics/components/quick-log-form";
import { TrendChartView } from "@/features/metrics/components/trend-chart";
import type { MetricLog } from "@/features/metrics/log-cadence";
import { WEIGHT_PRESET } from "@/features/metrics/metric-presets";
import { describeChange } from "@/features/metrics/metric-values";
import { firstDayOfRange, LONGEST_TREND_RANGE } from "@/features/metrics/trend-chart";
import { type CalendarDate, formatDayMonth } from "@/lib/calendar-date";
import { forecastGoal, type GoalForecast } from "../goal-forecast";
import { kilogramsPer } from "../units";
import { TrackMetricButton } from "./track-metric-button";

const paceFormat = new Intl.NumberFormat("en-GB", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function describePace(kgPerWeek: number): string {
  const amount = Math.abs(kgPerWeek);
  // "0.0 kg" would read as standing still.
  const text = amount < 0.1 ? "under 0.1" : paceFormat.format(amount);
  return `${text} kg a week ${kgPerWeek < 0 ? "down" : "up"}`;
}

export function describeForecast(
  forecast: GoalForecast,
  goalKg: number,
  today: CalendarDate,
): string {
  const goal = `${String(goalKg)} kg`;
  switch (forecast.kind) {
    case "AT_GOAL":
      return `You are at your goal of ${goal}. Well done!`;
    case "TOO_FEW":
      return `Log your weight at least three times over two weeks to see when you could reach ${goal}.`;
    case "STEADY":
      return `Your weight is steady, so there is no date for ${goal} yet.`;
    case "WRONG_WAY":
      return `Your trend is ${describePace(forecast.kgPerWeek)}, away from your goal of ${goal}.`;
    case "FAR_AWAY":
      return `Your trend is ${describePace(forecast.kgPerWeek)}. At that pace ${goal} is more than two years away.`;
    case "ON_THE_WAY":
      return `Your trend is ${describePace(forecast.kgPerWeek)}. If it goes on, you reach ${goal} around ${formatDayMonth(forecast.date, today.slice(0, 4))}.`;
  }
}

function WeightHero({
  log,
  goalKg,
  today,
}: Readonly<{ log: MetricLog; goalKg: number | null; today: CalendarDate }>) {
  const { metric, entries } = log;
  const latest = entries.at(-1);
  const previous = entries.at(-2);
  const factor = kilogramsPer(metric.unit);
  const forecast =
    goalKg === null || factor === null || !latest
      ? null
      : forecastGoal(
          entries.map(({ date, value }) => ({ date, kilograms: value * factor })),
          goalKg,
          today,
        );
  return (
    <AreaHero label="Your weight" isFlat>
      <div className="relative">
        <h2 className="text-sm font-semibold tracking-wide text-white/85 uppercase">Weight</h2>
        {latest ? (
          <p className="flex flex-wrap items-baseline gap-x-3">
            <MetricValue
              value={latest.value}
              unit={metric.unit}
              className="font-display text-4xl font-bold"
            />
            <span className="text-sm text-white/85">
              {previous
                ? describeChange(latest, previous, today)
                : `on ${formatDayMonth(latest.date, today.slice(0, 4))}`}
            </span>
          </p>
        ) : (
          <p className="text-white/85">Nothing logged in the last 90 days.</p>
        )}
      </div>
      {entries.length > 1 ? (
        <div className="relative">
          <TrendChartView
            metric={metric}
            entries={entries}
            firstDay={firstDayOfRange(today, LONGEST_TREND_RANGE)}
            lastDay={today}
          />
        </div>
      ) : null}
      {forecast && goalKg !== null ? (
        <p className="relative text-sm text-white/90">
          {describeForecast(forecast, goalKg, today)}
        </p>
      ) : null}
    </AreaHero>
  );
}

/**
 * The weight, its trend and when the goal comes within reach. It reads and logs the same "Weight"
 * metric as the Metrics screen, so nothing is entered twice.
 */
export function WeightSection({
  log,
  goalKg,
  today,
}: Readonly<{ log: MetricLog | undefined; goalKg: number | null; today: CalendarDate }>) {
  if (!log) {
    return (
      <section
        aria-labelledby="track-weight-heading"
        className="flex flex-col items-start gap-3 rounded-3xl bg-surface p-5 shadow-sm"
      >
        <h2 id="track-weight-heading" className="font-display text-xl font-bold">
          Track your weight
        </h2>
        <p className="text-sm text-ink/75">
          Once a week is enough. It also shows up in Metrics and Insights.
        </p>
        <TrackMetricButton preset={WEIGHT_PRESET}>Start tracking weight</TrackMetricButton>
      </section>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      <WeightHero log={log} goalKg={goalKg} today={today} />
      <div className="rounded-3xl bg-surface p-5 shadow-sm">
        <QuickLogForm metric={log.metric} today={today} />
        {kilogramsPer(log.metric.unit) === null ? (
          <p className="mt-3 text-sm text-warning">
            To work out your numbers, change the unit of your Weight metric to kg or lb in Metrics.
          </p>
        ) : null}
      </div>
    </div>
  );
}
