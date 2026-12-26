import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { PairedBarChart } from "@/components/paired-bar-chart";
import { RingChart } from "@/components/ring-chart";
import type { CalendarDate, CalendarMonth } from "@/lib/dates";
import { formatCompactAmount, formatMoney } from "@/lib/money";
import { requestErrorMessage } from "@/lib/problem";
import { groupSmallSlices, type RingSlice } from "@/lib/ring-chart";
import { useColors } from "@/lib/theme";
import { weeklyMoneyPairs } from "./month-weeks";
import { useCategoriesById, useMoneyDays, useSpendByCategory } from "./use-money";

const LOAD_FAILED = "Could not load this month's charts. Pull down to try again.";
const UNCATEGORISED = "Uncategorised";

/** Each category's part of the month's spending. Left out when nothing was spent. */
function SpendingRing({ month }: Readonly<{ month: CalendarMonth }>) {
  const colors = useColors();
  const { data } = useSpendByCategory(month);
  const categories = useCategoriesById();
  if (!data) return null;
  const slices = data.items.map(({ categoryId, categoryName, amountMinor }): RingSlice => {
    const category = categoryId ? categories.data?.get(categoryId) : undefined;
    return {
      key: categoryId ?? UNCATEGORISED,
      label: categoryName ?? UNCATEGORISED,
      value: amountMinor,
      color: category?.color ?? colors.planDone,
    };
  });
  const grouped = groupSmallSlices(slices, colors.chartOther);
  if (grouped.length === 0) return null;
  return (
    <Card>
      <Heading size="card">Where it went</Heading>
      <RingChart
        title="Share of spending"
        slices={grouped}
        formatValue={(amount) => formatMoney(amount, data.currency)}
        formatTotal={(amount) => formatCompactAmount(amount, data.currency)}
        totalLabel="spent"
      />
    </Card>
  );
}

interface MonthChartsProps {
  month: CalendarMonth;
  today: CalendarDate;
}

/** Income next to spending for each week. Left out in a month without either. */
function WeeklyMoney({ month, today }: Readonly<MonthChartsProps>) {
  const colors = useColors();
  const { data } = useMoneyDays(month);
  if (!data || (data.totals.incomeMinor === 0 && data.totals.expenseMinor === 0)) return null;
  return (
    <Card>
      <Heading size="card">Week by week</Heading>
      <PairedBarChart
        title="Income and spending per week"
        series={[
          { label: "Income", color: colors.chartPrimary },
          { label: "Spent", color: colors.chartSecondary },
        ]}
        pairs={weeklyMoneyPairs(data.buckets, today)}
        formatValue={(amount) => formatMoney(amount, data.currency)}
        formatTick={(amount) => formatCompactAmount(amount, data.currency)}
        touchHint="Touch a week to see its amounts"
      />
    </Card>
  );
}

/** The month in two pictures: what the money went on, and how each week went. */
export function MonthCharts({ month, today }: Readonly<MonthChartsProps>) {
  const spending = useSpendByCategory(month);
  const days = useMoneyDays(month);
  const error = spending.error ?? days.error;
  return (
    <>
      {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
      <SpendingRing month={month} />
      <WeeklyMoney month={month} today={today} />
    </>
  );
}
