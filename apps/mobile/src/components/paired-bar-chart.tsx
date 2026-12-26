import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SPACING, useColors } from "@/lib/theme";
import { BarPlot } from "./bar-plot";

export interface BarPair {
  key: string;
  /** Short text under the pair, e.g. "2 Nov". */
  label: string;
  /** The full name, e.g. "2 Nov – 8 Nov". */
  name: string;
  /** One value per series. Null when there is nothing to show yet, unlike zero. */
  values: readonly [number | null, number | null];
}

interface PairSeries {
  /** E.g. "Income". */
  label: string;
  color: string;
}

interface PairedBarChartProps {
  title: string;
  series: readonly [PairSeries, PairSeries];
  pairs: readonly BarPair[];
  formatValue: (value: number) => string;
  /** Shorter form for the axis. */
  formatTick: (value: number) => string;
  /** Shown until a pair is touched, e.g. "Touch a week to see its amounts". */
  touchHint: string;
}

/**
 * Two series side by side on one axis, to compare them with each other over time. Touching a pair
 * shows both amounts; a screen reader hears every pair, since it cannot touch them one by one.
 */
export function PairedBarChart({
  title,
  series,
  pairs,
  formatValue,
  formatTick,
  touchHint,
}: Readonly<PairedBarChartProps>) {
  const colors = useColors();
  const [touchedIndex, setTouchedIndex] = useState<number | null>(null);
  const touched = touchedIndex === null ? undefined : pairs[touchedIndex];

  const describe = ({ name, values }: BarPair) => {
    const parts = series.map(({ label }, index) => {
      const value = values[index] ?? null;
      return `${label.toLowerCase()} ${value === null ? "—" : formatValue(value)}`;
    });
    return `${name}: ${parts.join(", ")}`;
  };
  const known = pairs.filter(({ values }) => values.some((value) => value !== null && value > 0));

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${title}. ${known.map(describe).join(". ") || "Nothing yet"}`}
      style={styles.chart}
    >
      <View style={styles.legend}>
        {series.map(({ label, color }) => (
          <View key={label} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: color }]} />
            <Text style={{ color: colors.inkMuted }}>{label}</Text>
          </View>
        ))}
      </View>
      <Text style={{ color: touched ? colors.ink : colors.inkMuted }}>
        {touched ? describe(touched) : touchHint}
      </Text>
      <BarPlot
        testID={`${title} plot`}
        groups={pairs.map(({ key, label, values }) => ({
          key,
          label,
          bars: series.map((item, index) => ({
            key: item.label,
            value: values[index] ?? null,
            color: item.color,
          })),
        }))}
        formatTick={formatTick}
        touchedIndex={touchedIndex}
        onTouch={setTouchedIndex}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: SPACING.sm },
  legend: { flexDirection: "row", gap: SPACING.md },
  legendItem: { flexDirection: "row", alignItems: "center", gap: SPACING.xs },
  swatch: { width: 12, height: 12, borderRadius: 3 },
});
