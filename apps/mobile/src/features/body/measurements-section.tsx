import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import type { MetricLog } from "@/features/metrics/log-cadence";
import { LogDay } from "@/features/metrics/log-day";
import { MEASUREMENT_PRESETS } from "@/features/metrics/metric-presets";
import { formatChange, formatMetricValue } from "@/features/metrics/metric-values";
import { TrendLine } from "@/features/metrics/trend-line";
import { type CalendarDate, describeDay, formatDayMonth } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { TrackMetricButton } from "./track-metric-button";
import { type BodyLogs, findLog } from "./use-body-metrics";

function MeasurementCard({ log, today }: Readonly<{ log: MetricLog; today: CalendarDate }>) {
  const colors = useColors();
  const { metric, entries } = log;
  const first = entries[0];
  const latest = entries.at(-1);
  return (
    <Card>
      <Heading size="card">{metric.name}</Heading>
      {latest && first ? (
        <>
          <Text style={[styles.value, { color: colors.ink }]}>
            {formatMetricValue(latest.value, metric.unit)}
          </Text>
          <Text style={{ color: colors.inkMuted }}>
            {first === latest
              ? describeDay(latest.date, today)
              : `${formatChange(latest.value - first.value)} since ${formatDayMonth(first.date, today.slice(0, 4))}`}
          </Text>
        </>
      ) : (
        <Text style={{ color: colors.inkMuted }}>Nothing logged in the last 90 days</Text>
      )}
      {entries.length > 1 ? <TrendLine metric={metric} entries={entries} today={today} /> : null}
      <LogDay metric={metric} day={today} today={today} />
    </Card>
  );
}

/** Waist, chest and so on. Only the ones being tracked take up space; the rest are one tap away. */
export function MeasurementsSection({
  logs,
  today,
}: Readonly<{ logs: BodyLogs; today: CalendarDate }>) {
  const colors = useColors();
  const tracked = MEASUREMENT_PRESETS.flatMap(({ name }) => findLog(logs, name) ?? []);
  const untracked = MEASUREMENT_PRESETS.filter(({ name }) => !findLog(logs, name));
  return (
    <View style={styles.section}>
      <Heading>Measurements</Heading>
      <Text style={{ color: colors.inkMuted }}>
        About once a month is enough. They show changes that the scale misses.
      </Text>
      {tracked.map((log) => (
        <MeasurementCard key={log.metric.id} log={log} today={today} />
      ))}
      <View style={styles.choices}>
        {untracked.map((preset) => (
          <TrackMetricButton
            key={preset.name}
            preset={preset}
            label={`Add ${preset.name.toLowerCase()}`}
            variant="secondary"
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: SPACING.md },
  value: { fontSize: 24, fontWeight: "700" },
  choices: { flexDirection: "row", flexWrap: "wrap", gap: SPACING.sm },
});
