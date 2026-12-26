import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { SPACING, useColors } from "@/lib/theme";
import { BarPlot } from "./bar-plot";

const NOTHING_LOGGED = "Nothing logged";

export type BarTone = "primary" | "secondary";

export interface Bar {
  key: string;
  /** Short text under the bar, e.g. "Mon". Left out where labels would touch. */
  label: string;
  /** The full name, e.g. "Mon 23 Nov". */
  name: string;
  /** Null when there is no value, which is not the same as zero. */
  value: number | null;
}

interface BarChartProps {
  /** What the bars measure, e.g. "Weight lifted per week". */
  title: string;
  bars: readonly Bar[];
  formatValue: (value: number) => string;
  /** Shorter form for the axis; defaults to `formatValue`. */
  formatTick?: (value: number) => string;
  /** Gridlines fall on round numbers of this many values, e.g. 60 for minutes shown as hours. */
  tickUnit?: number;
  tone?: BarTone;
  /** A dashed line across the bars, such as a daily goal. */
  goal?: { value: number; label: string } | undefined;
}

/** Every bar that has something, since a screen reader user cannot touch the bars one by one. */
function describe(title: string, bars: readonly Bar[], formatValue: (value: number) => string) {
  const values = bars.flatMap(({ name, value }) =>
    value === null || value === 0 ? [] : [`${name} ${formatValue(value)}`],
  );
  return values.length === 0 ? `${title}: nothing yet` : `${title}: ${values.join(", ")}`;
}

function highestBar(bars: readonly Bar[]): Bar | undefined {
  return bars.reduce<Bar | undefined>(
    (best, bar) => ((bar.value ?? 0) > (best?.value ?? 0) ? bar : best),
    undefined,
  );
}

/**
 * One series of vertical bars from zero, growing in one after another. The line under the title
 * names the highest bar, or the one being touched.
 */
export function BarChart({
  title,
  bars,
  formatValue,
  formatTick = formatValue,
  tickUnit = 1,
  tone = "primary",
  goal,
}: Readonly<BarChartProps>) {
  const colors = useColors();
  const [touchedIndex, setTouchedIndex] = useState<number | null>(null);
  const touched = touchedIndex === null ? undefined : bars[touchedIndex];
  const highest = highestBar(bars);
  const barColor = tone === "primary" ? colors.chartPrimary : colors.chartSecondary;

  const readout = () => {
    if (touched) {
      const value = touched.value === null ? NOTHING_LOGGED : formatValue(touched.value);
      return `${touched.name}: ${value}`;
    }
    return highest ? `Highest: ${formatValue(highest.value ?? 0)}, ${highest.name}` : "Nothing yet";
  };

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={
        goal
          ? `${describe(title, bars, formatValue)}. ${goal.label}`
          : describe(title, bars, formatValue)
      }
      style={styles.chart}
    >
      <Text style={[styles.readout, { color: touched ? colors.ink : colors.inkMuted }]}>
        {readout()}
      </Text>
      <BarPlot
        testID={`${title} plot`}
        groups={bars.map(({ key, label, value }) => ({
          key,
          label,
          bars: [{ key, value, color: barColor }],
        }))}
        formatTick={formatTick}
        tickUnit={tickUnit}
        goalValue={goal?.value}
        touchedIndex={touchedIndex}
        onTouch={setTouchedIndex}
      />
      {goal ? <Text style={{ color: colors.inkMuted }}>- - {goal.label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: SPACING.sm },
  readout: { fontSize: 14 },
});
