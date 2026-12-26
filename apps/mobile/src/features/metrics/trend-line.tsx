import { useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { type CalendarDate, formatDayMonth, formatShortDate } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { useGrowth } from "@/lib/use-growth";
import { longestJoinedGap } from "./log-cadence";
import { formatMetricValue } from "./metric-values";
import { buildTrendChart, type TrendChart, type TrendPoint } from "./trend-chart";
import type { Metric, MetricEntry } from "./types";
import { firstLoadedDay } from "./use-metrics";

const PLOT_HEIGHT = 120;
const PLOT_PADDING = 6;
const LINE_WIDTH = 3;
const DOT_SIZE = 9;
/** Past this many points, dots would crowd the line, so only lone days get one. */
const MAX_POINTS_WITH_DOTS = 31;

interface TrendLineProps {
  metric: Metric;
  /** Oldest first. */
  entries: readonly MetricEntry[];
  today: CalendarDate;
}

/** What the chart shows, in words, for screen readers. */
function describeChart(metric: Metric, chart: TrendChart): string {
  const latest = chart.points.at(-1);
  if (!latest) return `No ${metric.name} values lately`;
  const format = (value: number) => formatMetricValue(value, metric.unit);
  const count = chart.points.length;
  return (
    `${metric.name}: ${String(count)} ${count === 1 ? "day" : "days"} logged, ` +
    `from ${format(chart.min)} to ${format(chart.max)}, ` +
    `latest ${format(latest.value)} on ${formatShortDate(latest.date)}`
  );
}

/** One straight piece of the line: a thin bar, turned around its middle. */
function LinePiece({
  from,
  to,
  color,
}: Readonly<{ from: TrendPoint; to: TrendPoint; color: string }>) {
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  return (
    <View
      style={[
        styles.piece,
        {
          backgroundColor: color,
          width: length + LINE_WIDTH,
          left: (from.x + to.x - length - LINE_WIDTH) / 2,
          top: (from.y + to.y - LINE_WIDTH) / 2,
          transform: [{ rotate: `${String(angle)}rad` }],
        },
      ]}
    />
  );
}

/**
 * The last 90 days as a line between the lowest and highest value. For values that move little,
 * such as weight, where bars from zero would all look the same.
 */
export function TrendLine({ metric, entries, today }: Readonly<TrendLineProps>) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const growth = useGrowth(entries.map(({ date, value }) => `${date}=${String(value)}`).join());
  const firstDay = firstLoadedDay(today);
  const box = { width, height: PLOT_HEIGHT, padding: PLOT_PADDING };
  const chart = buildTrendChart(entries, firstDay, today, box, longestJoinedGap(metric));
  const showsAllDots = chart.points.length <= MAX_POINTS_WITH_DOTS;
  const dots = showsAllDots
    ? chart.points
    : chart.segments.filter((run) => run.length === 1).flat();
  const muted = { color: colors.inkMuted };

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={describeChart(metric, chart)}>
      <View style={styles.body}>
        <View style={styles.axis}>
          <Text style={[styles.label, muted]}>{formatMetricValue(chart.max, null)}</Text>
          {chart.min === chart.max ? null : (
            <Text style={[styles.label, muted]}>{formatMetricValue(chart.min, null)}</Text>
          )}
        </View>
        <Animated.View
          onLayout={({ nativeEvent }) => {
            setWidth(nativeEvent.layout.width);
          }}
          style={[styles.plot, { borderColor: colors.border, opacity: growth }]}
        >
          {chart.segments.flatMap((run) =>
            run.slice(1).map((point, index) => {
              const from = run[index];
              return from ? (
                <LinePiece key={point.date} from={from} to={point} color={colors.chartPrimary} />
              ) : null;
            }),
          )}
          {dots.map(({ date, x, y }) => (
            <View
              key={date}
              style={[
                styles.dot,
                {
                  backgroundColor: colors.chartPrimary,
                  borderColor: colors.surface,
                  left: x - DOT_SIZE / 2,
                  top: y - DOT_SIZE / 2,
                },
              ]}
            />
          ))}
        </Animated.View>
      </View>
      <View style={styles.dates}>
        <Text style={[styles.label, muted]}>{formatDayMonth(firstDay)}</Text>
        <Text style={[styles.label, muted]}>{formatDayMonth(today)}</Text>
      </View>
    </View>
  );
}

const AXIS_WIDTH = 44;

const styles = StyleSheet.create({
  body: { flexDirection: "row", gap: SPACING.sm },
  axis: { width: AXIS_WIDTH, justifyContent: "space-between", alignItems: "flex-end" },
  plot: { flex: 1, height: PLOT_HEIGHT, borderBottomWidth: 1 },
  piece: { position: "absolute", height: LINE_WIDTH, borderRadius: LINE_WIDTH / 2 },
  dot: {
    position: "absolute",
    width: DOT_SIZE,
    height: DOT_SIZE,
    borderRadius: DOT_SIZE / 2,
    borderWidth: 1,
  },
  dates: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginLeft: AXIS_WIDTH + SPACING.sm,
    marginTop: SPACING.xs,
  },
  label: { fontSize: 12 },
});
