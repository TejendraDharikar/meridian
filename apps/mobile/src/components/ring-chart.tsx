import { Animated, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { buildRing, formatShare, type RingSegment, type RingSlice } from "@/lib/ring-chart";
import { SPACING, useColors } from "@/lib/theme";
import { useGrowth } from "@/lib/use-growth";

const SIZE = 160;
const STROKE_WIDTH = 22;
const RADIUS = (SIZE - STROKE_WIDTH) / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
/** Space between slices, so neighbours stay apart without relying on their colours. */
const GAP = 3;
/** What is left of a slice that is thinner than the gap. */
const MIN_LENGTH = 1;
/** The ring turns this far into place, to a start at the top. */
const TURN = ["-210deg", "-90deg"];

function Slice({ segment, isOnly }: Readonly<{ segment: RingSegment; isOnly: boolean }>) {
  const length = isOnly ? CIRCUMFERENCE : Math.max(segment.share * CIRCUMFERENCE - GAP, MIN_LENGTH);
  return (
    <Circle
      cx={SIZE / 2}
      cy={SIZE / 2}
      r={RADIUS}
      fill="none"
      stroke={segment.color}
      strokeWidth={STROKE_WIDTH}
      strokeDasharray={[length, CIRCUMFERENCE - length]}
      strokeDashoffset={-segment.start * CIRCUMFERENCE}
    />
  );
}

interface RingChartProps {
  title: string;
  /** Drawn in this order. Amounts of zero or less are left out. */
  slices: readonly RingSlice[];
  formatValue: (value: number) => string;
  /** Shorter form for the middle of the ring. */
  formatTotal: (value: number) => string;
  /** Under the total in the middle, e.g. "spent". */
  totalLabel: string;
}

/** Parts of a whole: a ring with the total in its middle, and every amount and share under it. */
export function RingChart({
  title,
  slices,
  formatValue,
  formatTotal,
  totalLabel,
}: Readonly<RingChartProps>) {
  const colors = useColors();
  const { total, segments } = buildRing(slices);
  const growth = useGrowth(segments.map(({ key, value }) => `${key}=${String(value)}`).join());
  const rotate = growth.interpolate({ inputRange: [0, 1], outputRange: TURN });

  return (
    <View style={styles.chart}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={`${title}: ${formatTotal(total)} ${totalLabel}`}
        style={styles.ring}
      >
        <Animated.View style={{ opacity: growth, transform: [{ rotate }] }}>
          <Svg width={SIZE} height={SIZE}>
            {segments.map((segment) => (
              <Slice key={segment.key} segment={segment} isOnly={segments.length === 1} />
            ))}
          </Svg>
        </Animated.View>
        <View style={styles.middle}>
          <Text style={[styles.total, { color: colors.ink }]}>{formatTotal(total)}</Text>
          <Text style={{ color: colors.inkMuted }}>{totalLabel}</Text>
        </View>
      </View>
      {segments.map(({ key, label, detail, color, value, share }) => (
        <View
          key={key}
          accessible
          accessibilityLabel={[label, detail, formatValue(value), formatShare(share)]
            .filter((part) => part !== undefined)
            .join(", ")}
          style={styles.row}
        >
          <View style={[styles.swatch, { backgroundColor: color }]} />
          <View style={styles.name}>
            <Text style={[styles.strong, { color: colors.ink }]}>{label}</Text>
            {detail ? <Text style={{ color: colors.inkMuted }}>{detail}</Text> : null}
          </View>
          <Text style={{ color: colors.inkMuted }}>{formatValue(value)}</Text>
          <Text style={[styles.strong, styles.share, { color: colors.ink }]}>
            {formatShare(share)}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chart: { gap: SPACING.sm },
  ring: { alignSelf: "center", marginVertical: SPACING.sm },
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  total: { fontSize: 20, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  swatch: { width: 12, height: 12, borderRadius: 3 },
  name: { flex: 1 },
  strong: { fontWeight: "600" },
  share: { minWidth: 40, textAlign: "right" },
});
