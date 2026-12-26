import { useState } from "react";
import { Text } from "react-native";
import { Card } from "@/components/card";
import { ChoiceGroup } from "@/components/choice-group";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import { PairedBarChart } from "@/components/paired-bar-chart";
import { type CalendarMonth, formatMonth, formatShortMonth } from "@/lib/dates";
import { formatCompactAmount, formatMoney } from "@/lib/money";
import { requestErrorMessage } from "@/lib/problem";
import { useColors } from "@/lib/theme";
import { TrendMonths } from "./trend-months";
import { TrendStats } from "./trend-stats";
import { describeSpendingChange } from "./trend-summary";
import { TrendTopCategories } from "./trend-top-categories";
import type { MoneyTrend, TrendLength } from "./types";
import { useMoneyTrend } from "./use-money";

const LOAD_FAILED = "Could not load your trends. Pull down to try again.";

// Text values, because a choice's value is text; mapped back to the number below.
const LENGTH_CHOICES = [
  { value: "3", label: "3 months" },
  { value: "6", label: "6 months" },
  { value: "12", label: "12 months" },
] as const;
type LengthChoice = (typeof LENGTH_CHOICES)[number]["value"];
const LENGTHS: Record<LengthChoice, TrendLength> = { "3": 3, "6": 6, "12": 12 };
/** Six months, matching the `months` default in the contract. */
const DEFAULT_LENGTH: LengthChoice = "6";

/** Income next to spending for each month, and how the last one compares with the one before. */
function MonthsChart({
  trend,
  isMonthInProgress,
}: Readonly<{ trend: MoneyTrend; isMonthInProgress: boolean }>) {
  const colors = useColors();
  const change = describeSpendingChange(trend.months, trend.currency, isMonthInProgress);
  return (
    <Card>
      <Heading size="card">Income and spending</Heading>
      <PairedBarChart
        title="Income and spending per month"
        series={[
          { label: "Income", color: colors.chartPrimary },
          { label: "Spent", color: colors.chartSecondary },
        ]}
        pairs={trend.months.map(({ month, incomeMinor, expenseMinor }) => ({
          key: month,
          label: formatShortMonth(month),
          name: formatMonth(month),
          values: [incomeMinor, expenseMinor],
        }))}
        formatValue={(amount) => formatMoney(amount, trend.currency)}
        formatTick={(amount) => formatCompactAmount(amount, trend.currency)}
        touchHint="Touch a month to see its amounts"
      />
      {change ? <Text style={{ color: colors.ink }}>{change}</Text> : null}
    </Card>
  );
}

interface TrendsViewProps {
  /** The last month of the period: the month being looked at. */
  month: CalendarMonth;
  isMonthInProgress: boolean;
  onSelectMonth: (month: CalendarMonth) => void;
}

/** Income, spending and net over the last 3, 6 or 12 months, up to the month being looked at. */
export function TrendsView({ month, isMonthInProgress, onSelectMonth }: Readonly<TrendsViewProps>) {
  const colors = useColors();
  const [length, setLength] = useState<LengthChoice>(DEFAULT_LENGTH);
  const { data: trend, error } = useMoneyTrend(month, LENGTHS[length]);
  const hasMoney = trend && (trend.totals.incomeMinor > 0 || trend.totals.expenseMinor > 0);

  return (
    <>
      <ChoiceGroup
        label={`Period ending ${formatMonth(month)}`}
        choices={LENGTH_CHOICES}
        value={length}
        onChange={setLength}
      />
      {error ? <Notice message={requestErrorMessage(error, LOAD_FAILED)} /> : null}
      {hasMoney ? (
        <>
          <TrendStats trend={trend} />
          <MonthsChart trend={trend} isMonthInProgress={isMonthInProgress} />
          <TrendMonths trend={trend} onSelectMonth={onSelectMonth} />
          <TrendTopCategories trend={trend} />
        </>
      ) : null}
      {trend && !hasMoney ? (
        <Text style={{ color: colors.inkMuted }}>No transactions in these months yet.</Text>
      ) : null}
      {trend || error ? null : <Text style={{ color: colors.inkMuted }}>Loading…</Text>}
    </>
  );
}
