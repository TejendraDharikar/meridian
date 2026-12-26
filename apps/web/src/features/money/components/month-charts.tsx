"use client";

import { type ReactNode, useId } from "react";
import { LoadError } from "@/components/ui/load-error";
import { PairedBarChart } from "@/components/ui/paired-bar-chart";
import { RingChart } from "@/components/ui/ring-chart";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { useInsights } from "@/features/insights/api/use-insights";
import { type CalendarDate, type CalendarMonth, monthRange } from "@/lib/calendar-date";
import { formatCompactMoney, formatMoney } from "@/lib/money";
import { useSpendByCategory } from "../api/use-money";
import { useExpenseColorsById } from "../category-colors";
import { weeklyMoneyPairs } from "../month-weeks";
import { spendingSlices } from "../spending-share";

const SKELETON_LINES = 5;
const WEEKLY_SERIES = [
  { label: "Income", toneClass: "bg-chart-income" },
  { label: "Spent", toneClass: "bg-chart-spent" },
] as const;

function ChartCard({ title, children }: Readonly<{ title: string; children: ReactNode }>) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="flex min-w-0 flex-1 basis-80 flex-col gap-4 rounded-3xl bg-surface p-5 shadow-sm"
    >
      <h2 id={headingId} className="font-display text-xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The month's spending as a ring. Left out when nothing was spent, which the list below says. */
function SpendingRing({ month }: Readonly<{ month: CalendarMonth }>) {
  const spending = useSpendByCategory(month);
  const colorsById = useExpenseColorsById();
  if (spending.isPending) {
    return (
      <ChartCard title="Where it went">
        <LinesSkeleton label="Loading the spending chart…" lines={SKELETON_LINES} />
      </ChartCard>
    );
  }
  // The list below asks for the same data, and has the message and the button to try again.
  if (spending.isError) return null;
  const { items, currency } = spending.data;
  const slices = spendingSlices(items, colorsById);
  if (slices.length === 0) return null;
  return (
    <ChartCard title="Where it went">
      <RingChart
        title="Share of spending"
        slices={slices}
        formatValue={(amount) => formatMoney(amount, currency)}
        formatTotal={(amount) => formatCompactMoney(amount, currency)}
        totalLabel="spent"
      />
    </ChartCard>
  );
}

interface MonthChartsProps {
  month: CalendarMonth;
  today: CalendarDate;
}

/** Income next to spending for each week. Left out in a month without either. */
function WeeklyMoney({ month, today }: MonthChartsProps) {
  const insights = useInsights("MONTH", monthRange(month).first);
  if (insights.isPending) {
    return (
      <ChartCard title="Week by week">
        <LinesSkeleton label="Loading the weekly chart…" lines={SKELETON_LINES} />
      </ChartCard>
    );
  }
  if (insights.isError) {
    return (
      <ChartCard title="Week by week">
        <LoadError onRetry={() => void insights.refetch()}>We could not load your weeks.</LoadError>
      </ChartCard>
    );
  }
  const { buckets, totals, currency } = insights.data;
  if (totals.incomeMinor === 0 && totals.expenseMinor === 0) return null;
  return (
    <ChartCard title="Week by week">
      <PairedBarChart
        title="Income and spending per week"
        series={WEEKLY_SERIES}
        pairs={weeklyMoneyPairs(buckets, today)}
        formatValue={(amount) => formatMoney(amount, currency)}
        formatTick={(amount) => formatCompactMoney(amount, currency)}
      />
    </ChartCard>
  );
}

/** The month in two pictures: what the money went on, and how each week went. */
export function MonthCharts({ month, today }: MonthChartsProps) {
  return (
    <div className="flex flex-wrap gap-4 empty:hidden">
      <SpendingRing month={month} />
      <WeeklyMoney month={month} today={today} />
    </div>
  );
}
