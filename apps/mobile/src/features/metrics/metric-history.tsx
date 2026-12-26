import { BarChart, type Bar } from "@/components/bar-chart";
import { addDays, type CalendarDate, formatDayMonth, formatShortDate } from "@/lib/dates";
import { goalLine } from "./goals";
import { formatMetricValue } from "./metric-values";
import type { Metric, MetricEntry } from "./types";

const CHART_DAYS = 30;

/** One bar per day up to today; days without a value have none, which is not the same as zero. */
export function historyBars(entries: readonly MetricEntry[], today: CalendarDate): Bar[] {
  const valueByDate = new Map(entries.map((entry) => [entry.date, entry.value]));
  return Array.from({ length: CHART_DAYS }, (_, index) => {
    const date = addDays(today, index + 1 - CHART_DAYS);
    return {
      key: date,
      label: formatDayMonth(date),
      name: formatShortDate(date),
      value: valueByDate.get(date) ?? null,
    };
  });
}

interface MetricHistoryProps {
  metric: Metric;
  entries: readonly MetricEntry[];
  today: CalendarDate;
}

/** The last 30 days as bars, with the goal line. */
export function MetricHistory({ metric, entries, today }: Readonly<MetricHistoryProps>) {
  return (
    <BarChart
      title={`${metric.name}, last ${String(CHART_DAYS)} days`}
      bars={historyBars(entries, today)}
      formatValue={(value) => formatMetricValue(value, metric.unit)}
      formatTick={(value) => formatMetricValue(value, null)}
      goal={goalLine(metric, metric.unit)}
    />
  );
}
