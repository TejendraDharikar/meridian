import { useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { buildBarAxis, labelInterval } from "@/lib/bar-chart";
import { SPACING, useColors } from "@/lib/theme";
import { useGrowth } from "@/lib/use-growth";

const PLOT_HEIGHT = 150;
const AXIS_WIDTH = 56;
/** The last bar starts this far into the animation; the ones before it are spread evenly. */
const LAST_BAR_START = 0.4;
/** Used before the plot is measured; the real width replaces it at once. */
const FALLBACK_WIDTH = 300;

/** Bars that stand together on the axis: one, or one per series. */
export interface BarGroup {
  key: string;
  /** Short text underneath, e.g. "Mon". Left out where labels would touch. */
  label: string;
  /** Null when there is no value; it takes up no height, like zero. */
  bars: readonly { key: string; value: number | null; color: string }[];
}

interface BarPlotProps {
  testID: string;
  groups: readonly BarGroup[];
  formatTick: (value: number) => string;
  /** Gridlines fall on round numbers of this many values. */
  tickUnit?: number;
  /** Where to draw a dashed line across the bars. */
  goalValue?: number | undefined;
  touchedIndex: number | null;
  onTouch: (index: number) => void;
}

/**
 * The axis, gridlines and vertical bars that every bar chart shares, growing in one after another.
 * It has no words of its own: the chart around it describes it and says what is being touched.
 */
export function BarPlot({
  testID,
  groups,
  formatTick,
  tickUnit = 1,
  goalValue,
  touchedIndex,
  onTouch,
}: Readonly<BarPlotProps>) {
  const colors = useColors();
  const bars = groups.flatMap((group) => group.bars);
  const growth = useGrowth(
    groups.map(({ key, bars: own }) => [key, ...own.map((bar) => bar.value)].join("=")).join(),
  );
  const [plotWidth, setPlotWidth] = useState(0);
  const axis = buildBarAxis([...bars.map((bar) => bar.value ?? 0), goalValue ?? 0], tickUnit);
  const labelEvery = labelInterval(groups.length, plotWidth || FALLBACK_WIDTH);

  const touch = (x: number) => {
    if (plotWidth === 0) return;
    const index = Math.floor((x / plotWidth) * groups.length);
    onTouch(Math.min(Math.max(index, 0), groups.length - 1));
  };

  return (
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
          testID={testID}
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
              {groups.map((group, index) => {
                const start = (index / Math.max(groups.length, 1)) * LAST_BAR_START;
                const scaleY = growth.interpolate({
                  inputRange: [start, 1],
                  outputRange: [0, 1],
                  extrapolate: "clamp",
                });
                return (
                  <View
                    key={group.key}
                    style={[
                      styles.column,
                      index === touchedIndex && { backgroundColor: colors.border },
                    ]}
                  >
                    {group.bars.map((bar) => (
                      <Animated.View
                        key={bar.key}
                        style={[
                          styles.bar,
                          {
                            backgroundColor: bar.color,
                            height: `${axis.toPercent(bar.value ?? 0)}%`,
                            transform: [{ scaleY }],
                          },
                        ]}
                      />
                    ))}
                  </View>
                );
              })}
            </View>
            {goalValue === undefined ? null : (
              <View
                style={[
                  styles.goal,
                  { borderColor: colors.inkMuted, bottom: `${axis.toPercent(goalValue)}%` },
                ]}
              />
            )}
          </View>
        </View>
        <View style={styles.labels}>
          {groups.map((group, index) => (
            <View key={group.key} style={styles.labelSlot}>
              {index % labelEvery === 0 ? (
                <Text numberOfLines={1} style={[styles.label, { color: colors.inkMuted }]}>
                  {group.label}
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

// Wide enough for "14 Dec" under a narrow bar; the text is centred on the bar and overflows it.
const LABEL_WIDTH = 48;

const styles = StyleSheet.create({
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
  column: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 1,
    borderRadius: 4,
  },
  bar: {
    flexGrow: 0,
    flexShrink: 1,
    flexBasis: "60%",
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
