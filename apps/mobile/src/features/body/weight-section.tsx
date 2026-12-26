import { StyleSheet, Text } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { Notice } from "@/components/notice";
import type { MetricLog } from "@/features/metrics/log-cadence";
import { LogDay } from "@/features/metrics/log-day";
import { WEIGHT_PRESET } from "@/features/metrics/metric-presets";
import {
  describeChange,
  formatMetricValue,
  getLatestEntries,
} from "@/features/metrics/metric-values";
import { TrendLine } from "@/features/metrics/trend-line";
import { type CalendarDate, describeDay } from "@/lib/dates";
import { useColors } from "@/lib/theme";
import { describeForecast } from "./describe-forecast";
import { forecastGoal } from "./goal-forecast";
import { TrackMetricButton } from "./track-metric-button";
import { kilogramsPer } from "./units";

const UNKNOWN_UNIT =
  "To work out your numbers, change the unit of your Weight metric to kg or lb in Metrics.";

interface WeightSectionProps {
  log: MetricLog | undefined;
  goalKg: number | null;
  today: CalendarDate;
}

function LatestWeight({ log, today }: Readonly<{ log: MetricLog; today: CalendarDate }>) {
  const colors = useColors();
  const { latest, previous } = getLatestEntries(log.entries);
  if (!latest) {
    return <Text style={{ color: colors.inkMuted }}>Nothing logged in the last 90 days</Text>;
  }
  const day = describeDay(latest.date, today);
  return (
    <>
      <Text style={[styles.value, { color: colors.ink }]}>
        {formatMetricValue(latest.value, log.metric.unit)}
      </Text>
      <Text style={{ color: colors.inkMuted }}>
        {previous ? `${day} · ${describeChange(latest, previous, today)}` : day}
      </Text>
    </>
  );
}

function Forecast({ log, goalKg, today }: Readonly<WeightSectionProps & { log: MetricLog }>) {
  const colors = useColors();
  const factor = kilogramsPer(log.metric.unit);
  if (goalKg === null || factor === null || log.entries.length === 0) return null;
  const points = log.entries.map(({ date, value }) => ({ date, kilograms: value * factor }));
  return (
    <Text style={{ color: colors.ink }}>
      {describeForecast(forecastGoal(points, goalKg, today), goalKg, today)}
    </Text>
  );
}

/**
 * The weight, its trend and when the goal comes within reach. It reads and logs the same "Weight"
 * metric as the Metrics screen, so nothing is entered twice.
 */
export function WeightSection({ log, goalKg, today }: Readonly<WeightSectionProps>) {
  const colors = useColors();
  if (!log) {
    return (
      <Card>
        <Heading>Track your weight</Heading>
        <Text style={{ color: colors.inkMuted }}>
          Once a week is enough. It also shows up in Metrics and Insights.
        </Text>
        <TrackMetricButton preset={WEIGHT_PRESET} label="Start tracking weight" />
      </Card>
    );
  }
  return (
    <Card>
      <Heading>Weight</Heading>
      <LatestWeight log={log} today={today} />
      {log.entries.length > 1 ? (
        <TrendLine metric={log.metric} entries={log.entries} today={today} />
      ) : null}
      <Forecast log={log} goalKg={goalKg} today={today} />
      <LogDay metric={log.metric} day={today} today={today} />
      {kilogramsPer(log.metric.unit) === null ? (
        <Notice message={UNKNOWN_UNIT} tone="warning" />
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({ value: { fontSize: 32, fontWeight: "700" } });
