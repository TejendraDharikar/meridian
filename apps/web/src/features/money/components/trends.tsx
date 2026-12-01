"use client";

import { useState } from "react";
import { LoadError } from "@/components/ui/load-error";
import { SegmentedChoice } from "@/components/ui/segmented-choice";
import { LinesSkeleton } from "@/components/ui/skeleton";
import { type CalendarMonth, formatMonth } from "@/lib/calendar-date";
import { useMoneyTrend } from "../api/use-money";
import { describeSpendingChange } from "../trend-summary";
import type { MoneyTrend, TrendLength } from "../types";
import { MoneyTrendChart } from "./money-trend-chart";
import { TrendStats } from "./trend-stats";
import { TrendTable } from "./trend-table";
import { TrendTopCategories } from "./trend-top-categories";

// String values, because the choice is a radio group; mapped back to the number below.
const LENGTH_OPTIONS = [
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
] as const;
type LengthOption = (typeof LENGTH_OPTIONS)[number]["value"];
const LENGTH_BY_OPTION: Record<LengthOption, TrendLength> = { "3": 3, "6": 6, "12": 12 };
/** Six months, matching the `months` default in the contract. */
const DEFAULT_LENGTH_OPTION: LengthOption = "6";

function hasAnyMoney(trend: MoneyTrend): boolean {
  return trend.totals.incomeMinor > 0 || trend.totals.expenseMinor > 0;
}

interface TrendsBodyProps {
  trend: MoneyTrend;
  isLastMonthInProgress: boolean;
  onSelectMonth: (month: CalendarMonth) => void;
}

function TrendsBody({ trend, isLastMonthInProgress, onSelectMonth }: TrendsBodyProps) {
  if (!hasAnyMoney(trend)) {
    return <p className="text-center">No transactions in these months yet.</p>;
  }
  const change = describeSpendingChange(trend.months, trend.currency, isLastMonthInProgress);
  return (
    <>
      <TrendStats trend={trend} />
      <MoneyTrendChart
        months={trend.months}
        currency={trend.currency}
        onSelectMonth={onSelectMonth}
      />
      {change ? <p className="text-sm">{change}</p> : null}
      <TrendTable trend={trend} />
      <TrendTopCategories trend={trend} />
    </>
  );
}

interface TrendsProps {
  /** The last month of the period: the month being viewed. */
  month: CalendarMonth;
  currentMonth: CalendarMonth;
  onSelectMonth: (month: CalendarMonth) => void;
}

/**
 * Income and spending over the last 3, 6 or 12 months up to the month being viewed: averages,
 * savings rate, best month, a chart, the change from the month before and the top categories.
 */
export function Trends({ month, currentMonth, onSelectMonth }: TrendsProps) {
  const [lengthOption, setLengthOption] = useState<LengthOption>(DEFAULT_LENGTH_OPTION);
  const trend = useMoneyTrend(month, LENGTH_BY_OPTION[lengthOption]);

  return (
    <div className="flex flex-col gap-5 rounded-2xl bg-surface p-5 shadow-sm">
      <SegmentedChoice
        // The month arrows above already name the month; screen readers still hear it.
        legend={`Period ending ${formatMonth(month)}`}
        isLegendHidden
        name="trend-length"
        options={LENGTH_OPTIONS}
        value={lengthOption}
        onChange={setLengthOption}
        width="fill"
      />
      {trend.isPending ? <LinesSkeleton label="Loading trends…" lines={5} /> : null}
      {trend.isError ? (
        <LoadError onRetry={() => void trend.refetch()}>We could not load your trends.</LoadError>
      ) : null}
      {trend.data ? (
        <TrendsBody
          trend={trend.data}
          isLastMonthInProgress={month === currentMonth}
          onSelectMonth={onSelectMonth}
        />
      ) : null}
    </div>
  );
}
