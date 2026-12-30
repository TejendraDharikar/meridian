// Copied from apps/web/src/features/insights/weekly-review.ts. Keep the two the same; share them on
// a third copy.

import { hasGoal } from "@/features/metrics/goals";
import { type CalendarDate, daysBetween, formatMinutes } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { formatAverage } from "./insight-cards";
import { shiftPeriod, startOfPeriod } from "./periods";
import type { Insights, MetricInsight } from "./types";

/** Monday to Wednesday, so a skipped day does not hide it. */
const REVIEW_DAYS = 3;
const MAX_SENTENCES = 5;
const PERCENT = 100;
const WEEK_BEFORE = "the week before";

/** The Monday of the last full week while its review is shown, or null later in the week. */
export function reviewedWeek(today: CalendarDate): CalendarDate | null {
  const thisWeek = startOfPeriod("WEEK", today);
  return daysBetween(thisWeek, today) < REVIEW_DAYS ? shiftPeriod("WEEK", thisWeek, -1) : null;
}

function count(amount: number, one: string, many: string): string {
  return amount === 1 ? `1 ${one}` : `${String(amount)} ${many}`;
}

/** ", 4 more than the week before", or nothing when there was no week before to compare with. */
function countComparison(current: number, previous: number): string {
  if (previous === 0) return "";
  const difference = current - previous;
  if (difference === 0) return `, as many as ${WEEK_BEFORE}`;
  return `, ${String(Math.abs(difference))} ${difference > 0 ? "more" : "fewer"} than ${WEEK_BEFORE}`;
}

function percentComparison(current: number, previous: number): string {
  if (previous <= 0) return "";
  const change = Math.round(((current - previous) / previous) * PERCENT);
  if (change === 0) return `, about the same as ${WEEK_BEFORE}`;
  return `, ${String(Math.abs(change))}% ${change > 0 ? "more" : "less"} than ${WEEK_BEFORE}`;
}

function describeActivities({ totals, previousTotals }: Insights): string | null {
  const done = totals.activitiesDone;
  if (done === 0) return null;
  const comparison = countComparison(done, previousTotals.activitiesDone);
  return `You did ${count(done, "activity", "activities")}${comparison}.`;
}

function describeTraining({ totals: { workouts, workoutMinutes } }: Insights): string | null {
  if (workouts === 0) return null;
  const times = workouts === 1 ? "once" : `${String(workouts)} times`;
  const duration = workoutMinutes > 0 ? `, for ${formatMinutes(workoutMinutes)}` : "";
  return `You trained ${times}${duration}.`;
}

function describeSpending({ totals, previousTotals, currency }: Insights): string | null {
  if (totals.expenseMinor === 0) return null;
  const comparison = percentComparison(totals.expenseMinor, previousTotals.expenseMinor);
  return `You spent ${formatMoney(totals.expenseMinor, currency)}${comparison}.`;
}

function describeIncome({ totals, currency }: Insights): string | null {
  if (totals.incomeMinor === 0) return null;
  return `You received ${formatMoney(totals.incomeMinor, currency)}.`;
}

function goalComparison(average: number, { goalMin, goalMax }: MetricInsight): string {
  if (goalMin === null && goalMax === null) return "";
  if (goalMin !== null && average < goalMin) return ", below your goal";
  if (goalMax !== null && average > goalMax) return ", above your goal";
  return ", within your goal";
}

function describeMetrics({ metrics }: Insights): string[] {
  const logged = metrics.filter((metric) => metric.average !== null);
  const byGoal = [...logged.filter(hasGoal), ...logged.filter((metric) => !hasGoal(metric))];
  return byGoal.map((metric) => {
    const comparison = goalComparison(metric.average ?? 0, metric);
    return `${metric.name} averaged ${formatAverage(metric)}${comparison}.`;
  });
}

/**
 * A whole week in a few facts, only about what was used. Nothing is called good or bad, as in
 * the rest of Insights. Empty when nothing was logged.
 */
export function reviewSentences(insights: Insights): string[] {
  return [
    describeActivities(insights),
    describeTraining(insights),
    describeSpending(insights),
    describeIncome(insights),
    ...describeMetrics(insights),
  ]
    .filter((sentence) => sentence !== null)
    .slice(0, MAX_SENTENCES);
}
