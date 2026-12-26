import { BarChart } from "@/components/ui/bar-chart";
import { CountUp } from "@/components/ui/count-up";
import { formatMetricValue } from "@/features/metrics/metric-values";
import type { CalendarDate } from "@/lib/calendar-date";
import { describeComparison } from "../comparison";
import {
  formatAverage,
  hasTotal,
  metricBars,
  metricGoalLine,
  totalBars,
  type TotalCard,
  totalCards,
} from "../insight-cards";
import { comparisonName, PERIOD_NOUNS } from "../periods";
import type { Insights, MetricInsight } from "../types";
import { InsightCard } from "./insight-card";

const GRID_CLASSES = "grid gap-4 md:grid-cols-2 xl:grid-cols-3";

interface TotalInsightProps {
  insights: Insights;
  card: TotalCard;
  today: CalendarDate;
}

function TotalInsight({ insights, card, today }: TotalInsightProps) {
  const { key, title, format, formatTick = format, tickUnit = 1, tone } = card;
  return (
    <InsightCard
      title={title}
      value={<CountUp value={insights.totals[key]} format={format} />}
      comparison={describeComparison(
        insights.totals[key],
        insights.previousTotals[key],
        comparisonName(insights),
      )}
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
  const { name, unit, daysLogged } = metric;
  const days = `${String(daysLogged)} ${daysLogged === 1 ? "day" : "days"} logged`;
  const comparison = describeComparison(
    metric.average,
    metric.previousAverage,
    comparisonName(insights),
  );
  return (
    <InsightCard
      title={`${name}, daily average`}
      value={formatAverage(metric)}
      comparison={comparison ? `${days} · ${comparison}` : days}
    >
      <BarChart
        title={name}
        bars={metricBars(insights, metric)}
        formatValue={(value) => formatMetricValue(value, unit)}
        formatTick={(value) => formatMetricValue(value, null)}
        goal={metricGoalLine(metric)}
      />
    </InsightCard>
  );
}

/** Every number that has something to show for the period. */
export function InsightGrid({
  insights,
  today,
}: Readonly<{ insights: Insights; today: CalendarDate }>) {
  const cards = totalCards(insights.currency).filter(({ key }) => hasTotal(insights, key));
  if (cards.length === 0 && insights.metrics.length === 0) {
    return (
      <p className="rounded-3xl bg-surface p-6 text-center shadow-sm">
        Nothing logged in this {PERIOD_NOUNS[insights.period]} or the one before. Tick off an
        activity, log a workout or a metric, and it will show up here.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-6">
      {cards.length > 0 ? (
        <section aria-label="Totals" className={GRID_CLASSES}>
          {cards.map((card) => (
            <TotalInsight key={card.key} insights={insights} card={card} today={today} />
          ))}
        </section>
      ) : null}
      {insights.metrics.length > 0 ? (
        <section aria-labelledby="insight-metrics-heading" className="flex flex-col gap-4">
          <h2 id="insight-metrics-heading" className="font-display text-xl font-bold">
            Metrics
          </h2>
          <div className={GRID_CLASSES}>
            {insights.metrics.map((metric) => (
              <MetricInsightCard key={metric.metricId} insights={insights} metric={metric} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
