// Copied from apps/web/src/features/insights/patterns.ts. Keep the two the same; share them on a third copy.

import { formatMetricValue } from "@/features/metrics/metric-values";
import type { CalendarDate } from "@/lib/dates";
import type { Insights, MetricInsight } from "./types";

const SLEEP_NAME = "sleep";
const MOOD_NAME = "mood";
/** What counts as a good night when the Sleep metric has no goal of its own. */
const DEFAULT_SLEEP_GOAL = 7;
/** Fewer days than this on either side says more about chance than about the person. */
const MIN_DAYS_PER_GROUP = 3;

export interface PatternGroup {
  label: string;
  days: number;
  average: number;
}

/** One metric's average on two sorts of day. */
export interface Pattern {
  title: string;
  unit: string | null;
  groups: readonly [PatternGroup, PatternGroup];
}

interface Day {
  value: number;
  isInFirst: boolean;
}

function groupOf(label: string, values: readonly number[]): PatternGroup {
  const average = values.reduce((sum, value) => sum + value, 0) / values.length;
  return { label, days: values.length, average };
}

function comparePair(
  title: string,
  unit: string | null,
  labels: readonly [string, string],
  days: readonly Day[],
): Pattern | null {
  const first = days.filter((day) => day.isInFirst).map((day) => day.value);
  const second = days.filter((day) => !day.isInFirst).map((day) => day.value);
  if (Math.min(first.length, second.length) < MIN_DAYS_PER_GROUP) return null;
  return { title, unit, groups: [groupOf(labels[0], first), groupOf(labels[1], second)] };
}

function findMetric(insights: Insights, name: string): MetricInsight | undefined {
  return insights.metrics.find((metric) => metric.name.toLowerCase() === name);
}

/** The metric's logged days, sorted into two groups by what else happened that day. */
function splitDays(
  insights: Insights,
  metric: MetricInsight,
  today: CalendarDate,
  isInFirst: (bucketIndex: number) => boolean | null,
): Day[] {
  return insights.buckets.flatMap(({ start }, index) => {
    const value = metric.buckets[index] ?? null;
    const side = isInFirst(index);
    return value === null || side === null || start > today ? [] : [{ value, isInFirst: side }];
  });
}

/**
 * Sleep next to mood and training, in a period with a bar per day. A year's bars are months, where
 * good and bad days have already been averaged away.
 */
export function findPatterns(insights: Insights, today: CalendarDate): Pattern[] {
  if (insights.period === "YEAR") return [];
  const sleep = findMetric(insights, SLEEP_NAME);
  const mood = findMetric(insights, MOOD_NAME);
  const isWorkoutDay = (index: number) => (insights.buckets[index]?.totals.workouts ?? 0) > 0;
  const patterns: (Pattern | null)[] = [];
  if (sleep && mood) {
    const goal = sleep.goalMin ?? DEFAULT_SLEEP_GOAL;
    const slept = formatMetricValue(goal, sleep.unit);
    patterns.push(
      comparePair(
        "Mood after sleep",
        mood.unit,
        [`After ${slept} or more`, "After less sleep"],
        splitDays(insights, mood, today, (index) => {
          const hours = sleep.buckets[index] ?? null;
          return hours === null ? null : hours >= goal;
        }),
      ),
    );
  }
  if (mood) {
    patterns.push(
      comparePair(
        "Mood and training",
        mood.unit,
        ["Workout days", "Rest days"],
        splitDays(insights, mood, today, isWorkoutDay),
      ),
    );
  }
  if (sleep) {
    patterns.push(
      comparePair(
        "Sleep and training",
        sleep.unit,
        ["Night before a workout", "Night before a rest day"],
        splitDays(insights, sleep, today, isWorkoutDay),
      ),
    );
  }
  return patterns.filter((pattern) => pattern !== null);
}
