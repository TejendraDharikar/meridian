import { StyleSheet, Text, View } from "react-native";
import type { CalendarDate } from "@/lib/dates";
import { RADIUS, SPACING, useColors } from "@/lib/theme";
import { monthTicks, percentOf, type TimelineWindow } from "./timeline";

/** More labels than this would touch each other on a phone. */
const MAX_MONTH_LABELS = 6;

/**
 * Places a label at a percentage of the axis. It is shifted back by the same share of its own
 * width, so it never sticks out at either end.
 */
function placeAt(percent: number) {
  return { left: `${percent}%`, transform: [{ translateX: `-${percent}%` }] } as const;
}

/** Month names and a "Today" mark above the plans' bars. Decorative: each plan says its dates. */
export function TimelineAxis({
  window,
  today,
}: Readonly<{ window: TimelineWindow; today: CalendarDate }>) {
  const colors = useColors();
  const ticks = monthTicks(window);
  const labelEvery = Math.max(1, Math.ceil(ticks.length / MAX_MONTH_LABELS));
  return (
    <View importantForAccessibility="no-hide-descendants">
      <View style={styles.line}>
        <Text
          maxFontSizeMultiplier={1}
          style={[
            styles.today,
            placeAt(percentOf(today, window)),
            { backgroundColor: colors.highlight, color: colors.onHighlight },
          ]}
        >
          Today
        </Text>
      </View>
      <View style={styles.line}>
        {ticks
          .filter((_, index) => index % labelEvery === 0)
          .map((tick) => (
            <Text
              key={tick.date}
              maxFontSizeMultiplier={1}
              style={[styles.month, placeAt(tick.percent), { color: colors.inkMuted }]}
            >
              {tick.label}
            </Text>
          ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  line: { height: 24 },
  today: {
    position: "absolute",
    paddingHorizontal: SPACING.sm,
    borderRadius: RADIUS,
    overflow: "hidden",
    fontSize: 12,
    lineHeight: 20,
    fontWeight: "700",
  },
  month: { position: "absolute", fontSize: 12, lineHeight: 20 },
});
