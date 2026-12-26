import { useEffect, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { buildBarAxis, labelInterval } from "@/lib/bar-chart";
import { useReducedMotion } from "@/lib/reduced-motion";
import { SPACING, useColors } from "@/lib/theme";

const PLOT_HEIGHT = 150;
const AXIS_WIDTH = 56;
const GROW_MS = 900;
/** The last bar starts this far into the animation; the ones before it are spread evenly. */
const LAST_BAR_START = 0.4;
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

/** Runs from 0 to 1 when the chart appears and whenever its values change. */
function useGrowth(signature: string): Animated.Value {
  const isMotionReduced = useReducedMotion();
  const [growth] = useState(() => new Animated.Value(isMotionReduced ? 1 : 0));
  useEffect(() => {
    if (isMotionReduced) {
      growth.setValue(1);
      return;
    }
    growth.setValue(0);
    const animation = Animated.timing(growth, {
      toValue: 1,
      duration: GROW_MS,
      easing: Easing.out((t) => Easing.cubic(t)),
      useNativeDriver: true,
    });
    animation.start();
    return () => {
      animation.stop();
    };
  }, [growth, signature, isMotionReduced]);
  return growth;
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
  const growth = useGrowth(bars.map((bar) => `${bar.key}=${String(bar.value)}`).join());
  const [plotWidth, setPlotWidth] = useState(0);
  const [touchedIndex, setTouchedIndex] = useState<number | null>(null);
  const axis = buildBarAxis([...bars.map((bar) => bar.value ?? 0), goal?.value ?? 0], tickUnit);
  const labelEvery = labelInterval(bars.length);
  const touched = touchedIndex === null ? undefined : bars[touchedIndex];
  const highest = highestBar(bars);
  const barColor = tone === "primary" ? colors.chartPrimary : colors.chartSecondary;

  const touch = (x: number) => {
    if (plotWidth === 0) return;
    const index = Math.floor((x / plotWidth) * bars.length);
    setTouchedIndex(Math.min(Math.max(index, 0), bars.length - 1));
  };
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
      <View style={styles.body}>
        <View style={styles.axis}>
          {axis.ticks.map((tick) => (
            <Text
              key={tick.value}
              numberOfLines={1}
              style={[styles.tick, { color: colors.inkMuted, bottom: `${tick.percent}%` }]}
            >
              {formatTick(tick.value)}
            </Text>
          ))}
        </View>
        <View style={styles.plotColumn}>
          <View
            testID={`${title} plot`}
            style={styles.plot}
            onLayout={({ nativeEvent }) => {
              setPlotWidth(nativeEvent.layout.width);
            }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={({ nativeEvent }) => {
              touch(nativeEvent.locationX);
            }}
            onResponderMove={({ nativeEvent }) => {
              touch(nativeEvent.locationX);
            }}
          >
            {/* Not touchable, so touches are always measured from the plot's own edge. */}
            <View pointerEvents="none" style={StyleSheet.absoluteFill}>
              {axis.ticks.map((tick) => (
                <View
                  key={tick.value}
                  style={[
                    styles.gridline,
                    {
                      backgroundColor: tick.value === 0 ? colors.inkMuted : colors.border,
                      bottom: `${tick.percent}%`,
                    },
                  ]}
                />
              ))}
              <View style={styles.bars}>
                {bars.map((bar, index) => {
                  const start = (index / Math.max(bars.length, 1)) * LAST_BAR_START;
                  return (
                    <View
                      key={bar.key}
                      style={[
                        styles.column,
                        index === touchedIndex && { backgroundColor: colors.border },
                      ]}
                    >
                      <Animated.View
                        style={[
                          styles.bar,
                          {
                            backgroundColor: barColor,
                            height: `${axis.toPercent(bar.value ?? 0)}%`,
                            transform: [
                              {
                                scaleY: growth.interpolate({
                                  inputRange: [start, 1],
                                  outputRange: [0, 1],
                                  extrapolate: "clamp",
                                }),
                              },
                            ],
                          },
                        ]}
                      />
                    </View>
                  );
                })}
              </View>
              {goal ? (
                <View
                  style={[
                    styles.goal,
                    { borderColor: colors.inkMuted, bottom: `${axis.toPercent(goal.value)}%` },
                  ]}
                />
              ) : null}
            </View>
          </View>
          <View style={styles.labels}>
            {bars.map((bar, index) => (
              <View key={bar.key} style={styles.labelSlot}>
                {index % labelEvery === 0 ? (
                  <Text numberOfLines={1} style={[styles.label, { color: colors.inkMuted }]}>
                    {bar.label}
                  </Text>
                ) : null}
              </View>
            ))}
          </View>
        </View>
      </View>
      {goal ? <Text style={{ color: colors.inkMuted }}>- - {goal.label}</Text> : null}
    </View>
  );
}

// Wide enough for "14 Dec" under a narrow bar; the text is centred on the bar and overflows it.
const LABEL_WIDTH = 48;

const styles = StyleSheet.create({
  chart: { gap: SPACING.sm },
  readout: { fontSize: 14 },
  body: { flexDirection: "row", gap: SPACING.sm, paddingTop: SPACING.sm },
  axis: { width: AXIS_WIDTH, height: PLOT_HEIGHT },
  tick: {
    position: "absolute",
    right: 0,
    fontSize: 12,
    lineHeight: 16,
    // Half the line, so the text is centred on its gridline.
    transform: [{ translateY: 8 }],
  },
  plotColumn: { flex: 1 },
  plot: { height: PLOT_HEIGHT },
  gridline: { position: "absolute", left: 0, right: 0, height: 1 },
  bars: { flex: 1, flexDirection: "row" },
  column: { flex: 1, alignItems: "center", justifyContent: "flex-end", borderRadius: 4 },
  bar: {
    width: "60%",
    maxWidth: 24,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    transformOrigin: "bottom",
  },
  goal: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 2,
    borderStyle: "dashed",
  },
  labels: { flexDirection: "row", paddingTop: SPACING.xs },
  labelSlot: { flex: 1, height: 18, alignItems: "center" },
  label: { position: "absolute", width: LABEL_WIDTH, textAlign: "center", fontSize: 12 },
});
