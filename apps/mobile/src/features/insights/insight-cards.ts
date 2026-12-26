// Copied from apps/web/src/features/insights/insight-cards.ts. Keep the two the same; share them on a third copy.

import type { Bar, BarTone } from "@/components/bar-chart";
import { formatVolume, GRAMS_PER_KILOGRAM } from "@/features/gym/units";
import { formatMetricValue } from "@/features/metrics/metric-values";
import type { CalendarDate } from "@/lib/dates";
import { formatMinutes } from "@/lib/dates";
import { formatCompactAmount, formatMoney } from "@/lib/money";
import { bucketNames } from "./periods";
import type { Insights, InsightTotals, MetricInsight } from "./types";

const MINUTES_PER_HOUR = 60;

export interface TotalCard {
  key: keyof InsightTotals;
  title: string;
  format: (value: number) => string;
  formatTick?: (value: number) => string;
  tickUnit?: number;
  tone: BarTone;
}

function counted(singular: string, plural: string) {
  return (count: number) => `${String(count)} ${count === 1 ? singular : plural}`;
}

/** The totals with a chart each, in the order they are shown. */
export function totalCards(currency: string): TotalCard[] {
  const money = {
    format: (amountMinor: number) => formatMoney(amountMinor, currency),
    formatTick: (amountMinor: number) => formatCompactAmount(amountMinor, currency),
  };
  return [
    {
      key: "activitiesDone",
      title: "Activities done",
      format: counted("activity", "activities"),
      formatTick: String,
      tone: "primary",
    },
    {
      key: "activityMinutes",
      title: "Time on activities",
      format: formatMinutes,
      tickUnit: MINUTES_PER_HOUR,
      tone: "primary",
    },
    {
      key: "workouts",
      title: "Workouts",
      format: counted("workout", "workouts"),
      formatTick: String,
      tone: "primary",
    },
    {
      key: "volumeGrams",
      title: "Weight lifted",
      format: formatVolume,
      tickUnit: GRAMS_PER_KILOGRAM,
      tone: "primary",
    },
    { key: "expenseMinor", title: "Spent", ...money, tone: "secondary" },
    { key: "incomeMinor", title: "Income", ...money, tone: "primary" },
  ];
}

/** Days that have not come yet have no value, which is not the same as zero. */
export function totalBars(
  insights: Insights,
  key: keyof InsightTotals,
  today: CalendarDate,
): Bar[] {
  return insights.buckets.map(({ start, totals }) => ({
    key: start,
    ...bucketNames(insights.period, start),
    value: start > today ? null : totals[key],
  }));
}

export function metricBars(insights: Insights, metric: MetricInsight): Bar[] {
  return insights.buckets.map(({ start }, index) => ({
    key: start,
    ...bucketNames(insights.period, start),
    value: metric.buckets[index] ?? null,
  }));
}

export function formatAverage({ average, unit }: MetricInsight): string {
  return average === null ? "Nothing logged" : formatMetricValue(average, unit);
}

/** Cards with nothing now and nothing before only take up space, so they are left out. */
export function hasTotal(insights: Insights, key: keyof InsightTotals): boolean {
  return insights.totals[key] !== 0 || insights.previousTotals[key] !== 0;
}
