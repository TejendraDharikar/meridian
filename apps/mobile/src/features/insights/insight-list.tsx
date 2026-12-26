import { StyleSheet, Text, View } from "react-native";
import { BarChart } from "@/components/bar-chart";
import { CountUp } from "@/components/count-up";
import { Heading } from "@/components/heading";
import { goalLine } from "@/features/metrics/goals";
import { formatMetricValue } from "@/features/metrics/metric-values";
import type { CalendarDate } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { describeComparison } from "./comparison";
import { InsightCard } from "./insight-card";
import {
  formatAverage,
  hasTotal,
  metricBars,
  totalBars,
  type TotalCard,
  totalCards,
} from "./insight-cards";
import { PatternList } from "./pattern-list";
import { comparisonName, PERIOD_NOUNS } from "./periods";
import type { Insights, MetricInsight } from "./types";

interface TotalInsightProps {
  insights: Insights;
  card: TotalCard;
  today: CalendarDate;
}

function TotalInsight({ insights, card, today }: Readonly<TotalInsightProps>) {
  const colors = useColors();
  const { key, title, format, formatTick = format, tickUnit = 1, tone } = card;
  const total = insights.totals[key];
  return (
    <InsightCard
      title={title}
      value={
        <CountUp value={total} format={format} style={[styles.value, { color: colors.ink }]} />
      }
      comparison={describeComparison(total, insights.previousTotals[key], comparisonName(insights))}
    >
      <BarChart
        title={title}
        bars={totalBars(insights, key, today)}
        formatValue={format}
        formatTick={formatTick}
        tickUnit={tickUnit}
        tone={tone}
      />
    </InsightCard>
  );
}

function MetricInsightCard({
  insights,
  metric,
}: Readonly<{ insights: Insights; metric: MetricInsight }>) {
  const colors = useColors();
  const { name, unit, daysLogged, average, previousAverage } = metric;
  const days = `${String(daysLogged)} ${daysLogged === 1 ? "day" : "days"} logged`;
  const comparison = describeComparison(average, previousAverage, comparisonName(insights));
  return (
    <InsightCard
      title={`${name}, daily average`}
      value={<Text style={[styles.value, { color: colors.ink }]}>{formatAverage(metric)}</Text>}
      comparison={comparison ? `${days} · ${comparison}` : days}
    >
      <BarChart
        title={name}
        bars={metricBars(insights, metric)}
        formatValue={(value) => formatMetricValue(value, unit)}
        formatTick={(value) => formatMetricValue(value, null)}
        goal={goalLine(metric, unit)}
      />
    </InsightCard>
  );
}

/** Every number that has something to show for the period. */
export function InsightList({
  insights,
  today,
}: Readonly<{ insights: Insights; today: CalendarDate }>) {
  const colors = useColors();
  const cards = totalCards(insights.currency).filter(({ key }) => hasTotal(insights, key));
  if (cards.length === 0 && insights.metrics.length === 0) {
    return (
      <Text style={{ color: colors.inkMuted }}>
        Nothing logged in this {PERIOD_NOUNS[insights.period]} or the one before. Tick off an
        activity or log a workout, and it will show up here.
      </Text>
    );
  }
  return (
    <View style={styles.list}>
      {cards.map((card) => (
        <TotalInsight key={card.key} insights={insights} card={card} today={today} />
      ))}
      {insights.metrics.length > 0 ? <Heading>Metrics</Heading> : null}
      {insights.metrics.map((metric) => (
        <MetricInsightCard key={metric.metricId} insights={insights} metric={metric} />
      ))}
      <PatternList insights={insights} today={today} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: SPACING.md },
  value: { fontSize: 24, fontWeight: "700" },
});
