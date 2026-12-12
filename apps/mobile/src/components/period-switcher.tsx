import { Pressable, StyleSheet, Text, View } from "react-native";
import { MIN_TOUCH_SIZE, SPACING, useColors } from "@/lib/theme";

interface PeriodSwitcherProps {
  /** The period shown, e.g. "Today" or "December 2026"; read out as the screen's heading. */
  label: string;
  /** What a screen reader says for each arrow, e.g. "Previous day". */
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
}

function Arrow({
  symbol,
  label,
  onPress,
}: Readonly<{ symbol: string; label: string; onPress: () => void }>) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={SPACING.sm}
      style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}
    >
      <Text style={[styles.symbol, { color: colors.accent }]}>{symbol}</Text>
    </Pressable>
  );
}

/** A heading with arrows either side, to step through days or months. */
export function PeriodSwitcher({
  label,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
}: Readonly<PeriodSwitcherProps>) {
  const colors = useColors();
  return (
    <View style={styles.row}>
      <Arrow symbol="‹" label={previousLabel} onPress={onPrevious} />
      <Text accessibilityRole="header" style={[styles.label, { color: colors.ink }]}>
        {label}
      </Text>
      <Arrow symbol="›" label={nextLabel} onPress={onNext} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: SPACING.sm },
  label: { flex: 1, fontSize: 28, fontWeight: "700", textAlign: "center" },
  arrow: {
    minWidth: MIN_TOUCH_SIZE,
    minHeight: MIN_TOUCH_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  symbol: { fontSize: 32, fontWeight: "600" },
  pressed: { opacity: 0.6 },
});
