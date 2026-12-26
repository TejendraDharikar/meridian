import { StyleSheet, View } from "react-native";
import { useColors } from "@/lib/theme";

const SCALE_MIN = 15;
const SCALE_MAX = 40;
const PERCENT = 100;
const MARKER_SIZE = 12;

/** Where a BMI sits among the classes. Decorative: the number and its class are in the text. */
export function BmiScale({ bmi }: Readonly<{ bmi: number }>) {
  const colors = useColors();
  const zones = [
    { from: SCALE_MIN, to: 18.5, color: colors.planUpcoming },
    { from: 18.5, to: 25, color: colors.chartPrimary },
    { from: 25, to: 30, color: colors.highlight },
    { from: 30, to: SCALE_MAX, color: colors.danger },
  ];
  const shown = Math.min(SCALE_MAX, Math.max(SCALE_MIN, bmi));
  const left = ((shown - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * PERCENT;
  return (
    <View importantForAccessibility="no-hide-descendants" style={styles.scale}>
      <View style={styles.zones}>
        {zones.map(({ from, to, color }) => (
          <View key={from} style={[styles.zone, { flex: to - from, backgroundColor: color }]} />
        ))}
      </View>
      <View
        style={[
          styles.marker,
          { left: `${left}%`, backgroundColor: colors.ink, borderColor: colors.surface },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Half a marker on each side, so it stays inside the card at both ends.
  scale: { height: 20, justifyContent: "center", marginHorizontal: MARKER_SIZE / 2 },
  zones: { flexDirection: "row", gap: 2 },
  zone: { height: 10, borderRadius: 2 },
  marker: {
    position: "absolute",
    width: MARKER_SIZE,
    height: 20,
    marginLeft: -MARKER_SIZE / 2,
    borderRadius: MARKER_SIZE / 2,
    borderWidth: 2,
  },
});
