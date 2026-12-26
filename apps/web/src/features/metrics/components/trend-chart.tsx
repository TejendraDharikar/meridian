"use client";

import { type CalendarDate, formatDayMonth, formatShortDate } from "@/lib/calendar-date";
import { useHasDrawn } from "@/lib/use-has-drawn";
import { longestJoinedGap } from "../log-cadence";
import { formatMetricValue } from "../metric-values";
import { buildTrendChart, type ChartBox, toSvgPath, type TrendChart } from "../trend-chart";
import type { Metric, MetricEntry } from "../types";

const BOX: ChartBox = { width: 600, height: 180, padding: 10 };
const DOT_RADIUS = 4;
/** Past this many points, dots would crowd the line, so only lone days get one. */
const MAX_POINTS_WITH_DOTS = 31;

const TONE_CLASSES = {
  hero: {
    text: "text-white/85",
    axis: "stroke-white/15",
    line: "stroke-highlight",
    dot: "fill-highlight",
  },
  surface: {
    text: "text-ink/75",
    axis: "stroke-ink/15",
    line: "stroke-accent",
    dot: "fill-accent",
  },
} as const;

interface TrendChartProps {
  metric: Metric;
  entries: readonly MetricEntry[];
  firstDay: CalendarDate;
  lastDay: CalendarDate;
  /** What it is drawn on: a dark hero card, or an ordinary one. */
  tone?: keyof typeof TONE_CLASSES;
}

/** What the chart shows, in words, for screen readers. */
function describeChart(metric: Metric, chart: TrendChart): string {
  const latest = chart.points.at(-1);
  if (!latest) return `No ${metric.name} values in this range`;
  const format = (value: number) => formatMetricValue(value, metric.unit);
  const count = chart.points.length;
  return (
    `${metric.name}: ${String(count)} ${count === 1 ? "day" : "days"} logged, ` +
    `from ${format(chart.min)} to ${format(chart.max)}, ` +
    `latest ${format(latest.value)} on ${formatShortDate(latest.date)}`
  );
}

/**
 * A metric's values over a range of days as a line that draws in. For a daily metric
 * a day without a value breaks the line, so missing days are visible.
 */
export function TrendChartView({
  metric,
  entries,
  firstDay,
  lastDay,
  tone = "hero",
}: TrendChartProps) {
  const colors = TONE_CLASSES[tone];
  const hasDrawn = useHasDrawn();
  const chart = buildTrendChart(entries, firstDay, lastDay, BOX, longestJoinedGap(metric));
  const showAllDots = chart.points.length <= MAX_POINTS_WITH_DOTS;
  const dots = showAllDots ? chart.points : chart.segments.filter((run) => run.length === 1).flat();

  return (
    <figure className="flex flex-col gap-2">
      <div className="flex gap-3">
        <div
          aria-hidden="true"
          className={`flex w-14 shrink-0 flex-col justify-between text-right text-xs ${colors.text}`}
        >
          <span>{chart.points.length > 0 ? formatMetricValue(chart.max, null) : ""}</span>
          <span>{chart.points.length > 0 ? formatMetricValue(chart.min, null) : ""}</span>
        </div>
        <svg
          viewBox={`0 0 ${String(BOX.width)} ${String(BOX.height)}`}
          className="h-auto min-w-0 flex-1 overflow-visible"
          role="img"
          aria-label={describeChart(metric, chart)}
        >
          <line
            x1={0}
            x2={BOX.width}
            y1={BOX.height - BOX.padding}
            y2={BOX.height - BOX.padding}
            className={colors.axis}
            strokeWidth={1}
          />
          {chart.segments.map((run) => (
            <path
              key={run[0]?.date}
              d={toSvgPath(run)}
              fill="none"
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
              // pathLength 1 lets one dash cover the whole run, so the offset can draw it in.
              pathLength={1}
              strokeDasharray={1}
              strokeDashoffset={hasDrawn ? 0 : 1}
              className={`${colors.line} transition-[stroke-dashoffset] duration-1000 ease-out motion-reduce:transition-none`}
            />
          ))}
          {dots.map((point) => (
            <circle
              key={point.date}
              cx={point.x}
              cy={point.y}
              r={DOT_RADIUS}
              className={`${colors.dot} transition-opacity delay-500 duration-500 motion-reduce:transition-none ${hasDrawn ? "opacity-100" : "opacity-0"}`}
            />
          ))}
        </svg>
      </div>
      <figcaption
        aria-hidden="true"
        className={`ml-17 flex justify-between text-xs ${colors.text}`}
      >
        <span>{formatDayMonth(firstDay)}</span>
        <span>{formatDayMonth(lastDay)}</span>
      </figcaption>
      {chart.points.length === 0 ? (
        <p className={`text-center text-sm ${colors.text}`}>No values in this range yet.</p>
      ) : null}
    </figure>
  );
}
