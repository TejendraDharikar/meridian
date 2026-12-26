import { StyleSheet, Text, View } from "react-native";
import { Card } from "@/components/card";
import { Heading } from "@/components/heading";
import { formatMetricValue, scaleMaximum } from "@/features/metrics/metric-values";
import type { CalendarDate } from "@/lib/dates";
import { SPACING, useColors } from "@/lib/theme";
import { findPatterns, type Pattern } from "./patterns";
import type { Insights } from "./types";

const PERCENT = 100;
const FRACTION_DIGITS = 10;

function PatternCard({ title, unit, groups }: Readonly<Pattern>) {
  const colors = useColors();
  const fullBar = scaleMaximum(unit) ?? Math.max(...groups.map((group) => group.average));
  return (
    <Card>
      <Heading size="card">{title}</Heading>
      {groups.map(({ label, days, average }) => {
        const value = formatMetricValue(
          Math.round(average * FRACTION_DIGITS) / FRACTION_DIGITS,
          unit,
        );
        const caption = `${label} · ${String(days)} days`;
        return (
          <View
            key={label}
            accessible
            accessibilityLabel={`${caption}: ${value}`}
            style={styles.group}
          >
            <Text style={{ color: colors.inkMuted }}>{caption}</Text>
            <View style={styles.bar}>
              <View style={[styles.track, { backgroundColor: colors.border }]}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: colors.chartPrimary,
                      width: `${(average / fullBar) * PERCENT}%`,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.value, { color: colors.ink }]}>{value}</Text>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

/** How sleep, mood and training go together. Left out until there are enough days to compare. */
export function PatternList({
  insights,
  today,
}: Readonly<{ insights: Insights; today: CalendarDate }>) {
  const colors = useColors();
  const patterns = findPatterns(insights, today);
  if (patterns.length === 0) return null;
  return (
    <>
      <Heading>What goes together</Heading>
      <Text style={{ color: colors.inkMuted }}>
        Daily averages side by side. One does not have to cause the other.
      </Text>
      {patterns.map((pattern) => (
        <PatternCard key={pattern.title} {...pattern} />
      ))}
    </>
  );
}

const styles = StyleSheet.create({
  group: { gap: SPACING.xs },
  bar: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: "hidden" },
  fill: { height: "100%", borderRadius: 5 },
  value: { fontSize: 16, fontWeight: "600" },
});
