// Copied from apps/web/src/features/money/month-weeks.ts. Keep the two the same; share them on a third copy.

import type { BarPair } from "@/components/paired-bar-chart";
import { startOfPeriod } from "@/features/insights/periods";
import type { Insights } from "@/features/insights/types";
import { type CalendarDate, formatDayMonth } from "@/lib/dates";

type Day = Insights["buckets"][number];

/** The month's days in weeks from Monday. The first and last week stop at the month's edges. */
function groupByWeek(days: readonly Day[]): [Day, ...Day[]][] {
  const weeks = new Map<CalendarDate, [Day, ...Day[]]>();
  for (const day of days) {
    const monday = startOfPeriod("WEEK", day.start);
    const week = weeks.get(monday);
    if (week) week.push(day);
    else weeks.set(monday, [day]);
  }
  return [...weeks.values()];
}

/** Income and spending for each week of a month. Weeks still to come have no values. */
export function weeklyMoneyPairs(days: readonly Day[], today: CalendarDate): BarPair[] {
  return groupByWeek(days).map((week) => {
    const first = week[0].start;
    const last = week.at(-1)?.start ?? first;
    const sum = (key: "incomeMinor" | "expenseMinor") =>
      week.reduce((total, day) => total + day.totals[key], 0);
    // A payment can be entered ahead of time, so a coming week is only empty when nothing is in it.
    const isBlank = first > today && sum("incomeMinor") === 0 && sum("expenseMinor") === 0;
    return {
      key: first,
      label: formatDayMonth(first),
      name:
        first === last
          ? formatDayMonth(first)
          : `${formatDayMonth(first)} – ${formatDayMonth(last)}`,
      values: isBlank ? [null, null] : [sum("incomeMinor"), sum("expenseMinor")],
    };
  });
}
